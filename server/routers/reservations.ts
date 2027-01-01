import { persistRequestWithReceipt } from "../notification-os/request-receipts.js";
import { z } from "zod";
import { and, desc, eq, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc.js";
import { db } from "../db.js";
import { bookings, payments, annonces, serviceTracking, users } from "../schema.js";
import { notifications } from "../modules/core.js";
import { ACOMPTE_PALIERS } from "@shared/plans.js";
import { requireSignedCheckout } from "../lib/stripe.js";
import { safeCheckoutSession } from "../lib/payment-errors.js";
import { env } from "../env.js";
import { createPaymentCheckout } from "../payment-engine/checkout.js";
import { devis as devisAcheminement } from "../vehicle-delivery/service.js";
import { diagnostiquer } from "../import-risk/service.js";

// Réservation avec acompte (§4.5) : bloque le véhicule 24h.
export const reservationsRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        annonceId: z.number(),
        acompte: z.number().refine((v) => ACOMPTE_PALIERS.includes(v as any), {
          message: "Acompte invalide (250, 500, 1000 ou 1500 €)",
        }),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [a] = await db.select().from(annonces).where(eq(annonces.id, input.annonceId)).limit(1);
      if (!a) throw new TRPCError({ code: "NOT_FOUND" });

      const stripe=requireSignedCheckout();
      const now = new Date();
      const end = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const [booking] = await db
        .insert(bookings)
        .values({
          vehicleId: input.annonceId,
          userId: ctx.user.uid,
          type: "purchase_visit",
          startDate: now,
          endDate: end,
          status: "pending",
          cautionAmount: String(input.acompte),
          cautionCurrency: "EUR",
          cautionStatus: "pending",
        })
        .returning();

      const [pay] = await db
        .insert(payments)
        .values({
          userId: ctx.user.uid,
          type: "society_acompte",
          bookingId: booking.id,
          vehicleId: input.annonceId,
          amount: String(input.acompte),
          currency: "EUR",
          status: "pending",
        })
        .returning();

      const session = await safeCheckoutSession(
        stripe,
        {
        mode: "payment",
        client_reference_id: String(ctx.user.uid),
        metadata: {
          user_id: String(ctx.user.uid),
          payment_id: String(pay.id),
          booking_id: String(booking.id),
          payment_kind: "reservation_acompte",
        },
        payment_intent_data: {
          metadata: {
            user_id: String(ctx.user.uid),
            payment_id: String(pay.id),
            booking_id: String(booking.id),
            payment_kind: "reservation_acompte",
          },
        },
        line_items: [
          {
            price_data: {
              currency: "eur",
              product_data: { name: `Acompte réservation — ${a.titre}` },
              unit_amount: Math.round(input.acompte * 100),
            },
            quantity: 1,
          },
        ],
        success_url: `${env.PUBLIC_URL}/vehicule/${input.annonceId}?reserve=1`,
        cancel_url: `${env.PUBLIC_URL}/vehicule/${input.annonceId}?canceled=1`,
        },
        {
          operation: "checkout:reservation_acompte",
          userId: ctx.user.uid,
          onFailure: async () => {
            await db.update(payments).set({ status: "failed" }).where(eq(payments.id, pay.id));
          },
        },
      );
      await db
        .update(bookings)
        .set({ cautionStripeSessionId: session.id })
        .where(eq(bookings.id, booking.id));
      await db.update(payments).set({ stripeSessionId: session.id }).where(eq(payments.id, pay.id));
      return { bookingId: booking.id, url: session.url, configured: true };
    }),

  /**
   * Achat comptant (§ bouton « Acheter »).
   *
   * L'acheminement peut être payé dans la même transaction : le montant vient
   * alors du moteur d'acheminement, jamais d'une saisie côté client. Sans
   * barème chiffrable ou en cas de blocage réglementaire, l'encaissement est
   * refusé — encaisser sur un montant que la plateforme ne sait pas tenir
   * transforme une vente en litige.
   */
  buyNow: protectedProcedure
    .input(
      z.object({
        annonceId: z.number(),
        avecAcheminement: z.boolean().optional(),
        paysArrivee: z.string().max(4).nullable().optional(),
        villeArrivee: z.string().max(120).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [a] = await db.select().from(annonces).where(eq(annonces.id, input.annonceId)).limit(1);
      if (!a) throw new TRPCError({ code: "NOT_FOUND" });

      const prixVehicule = Number(a.prix);
      if (!Number.isFinite(prixVehicule) || prixVehicule <= 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Prix indisponible pour cette annonce." });
      }

      const stripe=requireSignedCheckout();
      let acheminement: { total: number; label: string } | null = null;
      if (input.avecAcheminement) {
        const diag = await diagnostiquer({
          annonceId: input.annonceId,
          paysDestination: input.paysArrivee ?? null,
        });
        if (diag.bloquant) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Acheminement impossible vers ce pays : ${diag.resume}`,
          });
        }
        const d = await devisAcheminement({
          annonceId: input.annonceId,
          paysArrivee: input.paysArrivee ?? null,
          villeArrivee: input.villeArrivee ?? null,
          userId: ctx.user.uid,
          enregistrer: true,
        });
        if (d.total === null) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Le coût d'acheminement n'est pas chiffrable sur ce trajet : " +
              (d.manques[0] ?? "aucun barème enregistré") +
              ". Le paiement est retenu tant que le montant n'est pas justifiable.",
          });
        }
        acheminement = { total: d.total, label: d.modeLabel };
      }

      const montant = prixVehicule + (acheminement?.total ?? 0);

      const [pay] = await db
        .insert(payments)
        .values({
          userId: ctx.user.uid,
          type: "vehicle_purchase",
          vehicleId: input.annonceId,
          amount: String(montant),
          currency: a.devise || "EUR",
          status: "pending",
        })
        .returning();

      const session = await safeCheckoutSession(
        stripe,
        {
        mode: "payment",
        client_reference_id: String(ctx.user.uid),
        metadata: {
          user_id: String(ctx.user.uid),
          payment_id: String(pay.id),
          payment_kind: "vehicle_purchase",
        },
        payment_intent_data: {
          metadata: {
            user_id: String(ctx.user.uid),
            payment_id: String(pay.id),
            payment_kind: "vehicle_purchase",
          },
        },
        line_items: [
          {
            price_data: {
              currency: (a.devise || "EUR").toLowerCase(),
              product_data: { name: `Achat véhicule — ${a.titre}` },
              unit_amount: Math.round(prixVehicule * 100),
            },
            quantity: 1,
          },
          ...(acheminement
            ? [
                {
                  price_data: {
                    currency: (a.devise || "EUR").toLowerCase(),
                    product_data: { name: `Acheminement — ${acheminement.label}` },
                    unit_amount: Math.round(acheminement.total * 100),
                  },
                  quantity: 1,
                },
              ]
            : []),
        ],
        success_url: `${env.PUBLIC_URL}/vehicule/${input.annonceId}?achat=1`,
        cancel_url: `${env.PUBLIC_URL}/vehicule/${input.annonceId}?canceled=1`,
        },
        {
          operation: "checkout:vehicle_purchase",
          userId: ctx.user.uid,
          onFailure: async () => {
            await db.update(payments).set({ status: "failed" }).where(eq(payments.id, pay.id));
          },
        },
      );
      await db.update(payments).set({ stripeSessionId: session.id }).where(eq(payments.id, pay.id));
      return { paymentId: pay.id, url: session.url, configured: true };
    }),

  /**
   * Demande de réservation d'un véhicule de location (pro, utilitaire, camion,
   * minibus, VTC/Taxi, particulier).
   *
   * Ces catalogues ne sont pas encore adossés à une annonce en base : la
   * demande est donc enregistrée comme un suivi de service réel et notifiée,
   * puis reprise par l'équipe. Rien n'est présenté comme « payé » ou
   * « confirmé » tant qu'un loueur n'a pas répondu.
   */
  requestLocation: protectedProcedure
    .input(
      z.object({
        univers: z.string().min(1).max(32),
        vehiculeRef: z.string().min(1).max(64),
        vehiculeTitre: z.string().min(1).max(255),
        dateDebut: z.string().max(32).optional(),
        dateFin: z.string().max(32).optional(),
        montantEstime: z.number().nonnegative().optional(),
        devise: z.string().max(4).default("EUR"),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (!/^[1-9][0-9]{0,9}$/.test(input.vehiculeRef) || Number(input.vehiculeRef)>2147483647) throw new TRPCError({code:"BAD_REQUEST",message:"Une annonce de location réelle est requise."});
      const valid = (v:string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
      if ((input.dateDebut || input.dateFin) && (!input.dateDebut || !input.dateFin || !valid(input.dateDebut) || !valid(input.dateFin) || input.dateFin<=input.dateDebut)) throw new TRPCError({code:"BAD_REQUEST",message:"Période de location invalide."});
      const {row}=await persistRequestWithReceipt({kind:"rental_location",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx => {
        const [vehicle] = await tx.select({id:annonces.id,titre:annonces.titre,ownerId:annonces.ownerId}).from(annonces).where(and(eq(annonces.id,Number(input.vehiculeRef)),eq(annonces.type,"location"),eq(annonces.status,"publiee"))).limit(1);
        if (!vehicle) throw new TRPCError({code:"NOT_FOUND",message:"Annonce de location indisponible."});
        if(vehicle.ownerId===ctx.user.uid) throw new TRPCError({code:"BAD_REQUEST",message:"Vous êtes le loueur de cette annonce."});
        const detail = [input.dateDebut&&input.dateFin?`Du ${input.dateDebut} au ${input.dateFin}`:null,`Référence véhicule ${vehicle.id}`].filter(Boolean).join(" · ");
        const [created] = await tx.insert(serviceTracking).values({userId:ctx.user.uid,serviceType:"location",serviceId:vehicle.id,titre:`Location ${vehicle.titre}`.slice(0,255),status:"nouveau",statusLabel:"Demande envoyée — en attente du loueur",detail}).returning();
        const reference = `LOC-${created.id}`;
        await tx.update(serviceTracking).set({reference}).where(eq(serviceTracking.id,created.id));
        await tx.insert(notifications).values([
          {userId:ctx.user.uid,type:"reservation",title:`Demande ${reference}`,body:"Demande enregistrée. Aucun paiement ni réservation confirmée.",url:"/louer/historique"},
          {userId:vehicle.ownerId,type:"reservation",title:`Nouvelle demande ${reference}`,body:`Une demande de location concerne ${vehicle.titre}.`,url:"/louer/tableau-bord-loueur"}
        ]);
        return {...created,reference};
      },async(tx,id)=>(await tx.select().from(serviceTracking).where(and(eq(serviceTracking.id,id),eq(serviceTracking.userId,ctx.user.uid),eq(serviceTracking.serviceType,"location"))).limit(1))[0],row=>({reference:row.reference!}));
      return {id:row.id,reference:row.reference!};
    }),

  myLocationRequests: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),offset:z.number().int().nonnegative().default(0)})).query(async ({ctx,input})=>{
    if(input.sessionUserId!==ctx.user.uid) throw new TRPCError({code:"FORBIDDEN"});
    return db.select({id:serviceTracking.id,reference:serviceTracking.reference,titre:serviceTracking.titre,status:serviceTracking.status,statusLabel:serviceTracking.statusLabel,detail:serviceTracking.detail,createdAt:serviceTracking.createdAt}).from(serviceTracking).where(and(eq(serviceTracking.userId,ctx.user.uid),eq(serviceTracking.serviceType,"location"))).orderBy(desc(serviceTracking.createdAt)).limit(25).offset(input.offset);
  }),
  ownerLocationRequests: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),offset:z.number().int().nonnegative().default(0)})).query(async ({ctx,input})=>{
    if(input.sessionUserId!==ctx.user.uid) throw new TRPCError({code:"FORBIDDEN"});
    return db.select({id:serviceTracking.id,reference:serviceTracking.reference,titre:serviceTracking.titre,status:serviceTracking.status,statusLabel:serviceTracking.statusLabel,detail:serviceTracking.detail,createdAt:serviceTracking.createdAt}).from(serviceTracking).innerJoin(annonces,eq(annonces.id,serviceTracking.serviceId)).where(and(eq(annonces.ownerId,ctx.user.uid),eq(annonces.type,"location"),eq(serviceTracking.serviceType,"location"))).orderBy(desc(serviceTracking.createdAt)).limit(25).offset(input.offset);
  }),
  respondLocationRequest: protectedProcedure.input(z.object({sessionUserId:z.number().int().positive(),id:z.number().int().positive(),status:z.enum(["en_etude","reponse_loueur","refusee"]),note:z.string().trim().min(3).max(1000)})).mutation(async ({ctx,input})=>{
    if(input.sessionUserId!==ctx.user.uid) throw new TRPCError({code:"FORBIDDEN"});
    return db.transaction(async tx=>{
      const [row]=await tx.select({id:serviceTracking.id,userId:serviceTracking.userId,status:serviceTracking.status,detail:serviceTracking.detail,reference:serviceTracking.reference}).from(serviceTracking).innerJoin(annonces,eq(annonces.id,serviceTracking.serviceId)).where(and(eq(serviceTracking.id,input.id),eq(serviceTracking.serviceType,"location"),eq(annonces.type,"location"),eq(annonces.ownerId,ctx.user.uid))).limit(1);
      if(!row)throw new TRPCError({code:"NOT_FOUND"});
      if(!["nouveau","en_etude"].includes(row.status))throw new TRPCError({code:"CONFLICT",message:"Cette demande a déjà été traitée."});
      const label={en_etude:"En cours d’étude",reponse_loueur:"Réponse du loueur — pas de réservation confirmée",refusee:"Demande déclinée"}[input.status];
      const changed=await tx.update(serviceTracking).set({status:input.status,statusLabel:label,detail:[row.detail,`Réponse du loueur : ${input.note}`].filter(Boolean).join("\n")}).where(and(eq(serviceTracking.id,row.id),eq(serviceTracking.status,row.status))).returning({id:serviceTracking.id});
      if(!changed.length)throw new TRPCError({code:"CONFLICT",message:"Cette demande a été modifiée."});
      await tx.insert(notifications).values({userId:row.userId,type:"reservation",title:`Suivi ${row.reference??row.id}`,body:label,url:"/louer/historique"});
      return {id:row.id,status:input.status};
    });
  }),

  /**
   * Règlement de l'acompte d'une réservation DÉJÀ ouverte.
   *
   * Le bouton « Régler l'acompte » d'une réservation en attente ne doit pas
   * recréer une réservation : il reprend celle-ci et ouvre l'encaissement de
   * son montant. Un acompte déjà payé est refusé plutôt que débité deux fois.
   */
  payCaution: protectedProcedure
    .input(z.object({ bookingId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const [booking] = await db
        .select()
        .from(bookings)
        .where(eq(bookings.id, input.bookingId))
        .limit(1);
      if (!booking || booking.userId !== ctx.user.uid) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Réservation introuvable" });
      }
      if (booking.cautionStatus !== "pending" || !["pending","accepted"].includes(booking.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cette réservation ne peut plus recevoir d’acompte." });
      }
      const montant = Number(booking.cautionAmount);
      if (!Number.isFinite(montant) || montant <= 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Aucun montant d'acompte n'est fixé sur cette réservation.",
        });
      }
      const [a] = await db
        .select()
        .from(annonces)
        .where(eq(annonces.id, booking.vehicleId))
        .limit(1);

      const res = await createPaymentCheckout({
        userId: ctx.user.uid,
        kind: "reservation_acompte",
        amount: montant,
        currency: booking.cautionCurrency || "EUR",
        label: `Acompte réservation — ${a?.titre ?? `véhicule #${booking.vehicleId}`}`,
        metadata: { booking_id: booking.id },
        vehicleId: booking.vehicleId,
        bookingId: booking.id,
        successPath: `/vehicule/${booking.vehicleId}?reserve=1`,
        cancelPath: `/compte?tab=reservations&canceled=1`,
      });
      return res;
    }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(bookings)
      .where(eq(bookings.userId, ctx.user.uid))
      .orderBy(desc(bookings.createdAt));
  }),

  // Fiche détaillée d'une réservation : véhicule réservé, montants, statut du
  // paiement (acompte) et étapes. Réservée au titulaire de la réservation.
  detail: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const [booking] = await db
        .select()
        .from(bookings)
        .where(eq(bookings.id, input.id))
        .limit(1);
      if (!booking || booking.userId !== ctx.user.uid) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      const [annonce] = await db
        .select()
        .from(annonces)
        .where(eq(annonces.id, booking.vehicleId))
        .limit(1);
      const pays = await db
        .select()
        .from(payments)
        .where(and(eq(payments.bookingId, booking.id),eq(payments.userId,ctx.user.uid)))
        .orderBy(desc(payments.createdAt));
      return {
        booking,
        annonce: annonce ?? null,
        payments: pays,
      };
    }),

  // Historique réel des paiements de l'utilisateur (table `payments`,
  // alimentée par createPaymentCheckout depuis tout le serveur — dépannage,
  // devis, réservation, abonnement, etc.). Manquait tout court : aucune
  // procédure ne permettait à un client de voir ses propres paiements.
  mesPaiements: protectedProcedure
    .input(z.object({ limit: z.number().min(1).max(200).default(100) }).optional())
    .query(async ({ ctx, input }) => {
      return db
        .select()
        .from(payments)
        .where(eq(payments.userId, ctx.user.uid))
        .orderBy(desc(payments.createdAt))
        .limit(input?.limit ?? 100);
    }),

  // ── Côté vendeur : réservations ET visites reçues sur SES annonces ──────
  // Le moteur de réservation (create, ci-dessus) n'avait jamais de pendant
  // vendeur : un professionnel ne pouvait ni voir les demandes reçues sur
  // son propre stock, ni les valider/refuser — la table réelle (bookings)
  // existait déjà pour les deux types (purchase_visit ET test_drive), seul
  // manquait ce côté du flux. Les deux types partagent le même statut
  // pending/accepted/rejected : une seule liste, jamais un second registre
  // pour les visites.
  mesReservationsRecues: protectedProcedure.query(async ({ ctx }) => {
    const rows = await db
      .select({ booking: bookings, annonce: annonces, acheteurNom: users.name })
      .from(bookings)
      .innerJoin(annonces, eq(bookings.vehicleId, annonces.id))
      .innerJoin(users, eq(bookings.userId, users.id))
      .where(and(eq(annonces.ownerId, ctx.user.uid), inArray(bookings.type, ["purchase_visit", "test_drive"])))
      .orderBy(desc(bookings.createdAt));
    return rows.map((r) => ({
      id: r.booking.id,
      type: r.booking.type,
      client: r.acheteurNom,
      vehicule: r.annonce.titre,
      acompte: r.booking.cautionAmount ? Number(r.booking.cautionAmount) : 0,
      devise: r.booking.cautionCurrency ?? "EUR",
      message: r.booking.message,
      statut: r.booking.status,
      cautionStatus: r.booking.cautionStatus,
      createdAt: r.booking.createdAt,
    }));
  }),

  // Valide ou refuse une réservation OU une visite reçue — réservé au
  // vendeur propriétaire de l'annonce concernée, jamais à l'acheteur ni à
  // un tiers. Le champ `type` de la réservation décide seul du message
  // envoyé, jamais un second point d'entrée pour les visites.
  repondreReservationRecue: protectedProcedure
    .input(z.object({ bookingId: z.number(), accepter: z.boolean(), motifRefus: z.string().max(500).optional() }))
    .mutation(async ({ ctx, input }) => {
      const [booking] = await db.select().from(bookings).where(eq(bookings.id, input.bookingId)).limit(1);
      if (!booking) throw new TRPCError({ code: "NOT_FOUND", message: "Réservation introuvable" });
      const [annonce] = await db.select().from(annonces).where(eq(annonces.id, booking.vehicleId)).limit(1);
      if (!annonce || annonce.ownerId !== ctx.user.uid) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Cette réservation ne concerne pas une de vos annonces." });
      }
      if (booking.status !== "pending") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cette réservation a déjà reçu une réponse." });
      }
      const estVisite = booking.type === "test_drive";
      const [updated] = await db
        .update(bookings)
        .set({
          status: input.accepter ? "accepted" : "rejected",
          rejectionReason: input.accepter ? null : (input.motifRefus ?? null),
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, input.bookingId))
        .returning();
      const nom = estVisite ? "visite" : "réservation";
      await db.insert(notifications).values({
        userId: booking.userId,
        type: "reservation",
        title: input.accepter ? (estVisite ? "Visite confirmée" : "Réservation acceptée") : (estVisite ? "Visite refusée" : "Réservation refusée"),
        body: input.accepter
          ? `Votre ${nom} pour "${annonce.titre}" a été ${estVisite ? "confirmée" : "acceptée"} par le vendeur.`
          : `Votre ${nom} pour "${annonce.titre}" a été refusée${input.motifRefus ? ` : ${input.motifRefus}` : "."}`,
        url: `/vehicule/${annonce.id}`,
      });
      return updated;
    }),

  // ── Visite véhicule (test_drive) ────────────────────────────────────────
  // Le type "test_drive" existait dans bookingTypeEnum depuis toujours mais
  // n'était utilisé nulle part : CentreVisiteVehicule.tsx proposait un choix
  // de créneau qui n'aboutissait à rien. Réutilise exactement le même moteur
  // bookings que les réservations avec acompte (même liste vendeur
  // mesReservationsRecues, même mutation repondreReservationRecue), jamais
  // un second registre.
  demanderVisite: protectedProcedure
    .input(
      z.object({
        annonceId: z.number(),
        mode: z.enum(["sur_place", "visio", "appel_video"]),
        date: z.string().min(1),
        creneau: z.string().min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const [a] = await db.select().from(annonces).where(eq(annonces.id, input.annonceId)).limit(1);
      if (!a) throw new TRPCError({ code: "NOT_FOUND" });
      const modeLabel = { sur_place: "Visite sur place", visio: "Visio", appel_video: "Appel vidéo" }[input.mode];
      const {row:booking}=await persistRequestWithReceipt({kind:"vehicle_visit",userId:ctx.user.uid,language:ctx.req.cookies?.mkapms_lang,fingerprint:input},async tx=>{
      const [booking] = await tx
        .insert(bookings)
        .values({
          vehicleId: input.annonceId,
          userId: ctx.user.uid,
          type: "test_drive",
          startDate: new Date(`${input.date}T00:00:00`),
          message: `${modeLabel} — créneau souhaité : ${input.creneau}`,
        })
        .returning();
      await tx.insert(notifications).values({
        userId: a.ownerId,
        type: "reservation",
        title: "Demande de visite",
        body: `Un acheteur souhaite visiter "${a.titre}" (${modeLabel}, créneau ${input.creneau}).`,
        url: "/vente/reservations",
      });
      return booking;
      },async(tx,id)=>(await tx.select().from(bookings).where(and(eq(bookings.id,id),eq(bookings.userId,ctx.user.uid),eq(bookings.type,"test_drive"))).limit(1))[0],row=>({reference:`VIS-${row.id}`}));
      return booking;
    }),
});
