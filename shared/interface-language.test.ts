import {test} from "node:test";
import assert from "node:assert/strict";
import {INTERFACE_LANGUAGES,isInterfaceLanguage,assistantLanguageInstruction} from "./interface-language";
test("Language preference is allowlisted, not arbitrary prompt text",()=>{
 assert.equal(INTERFACE_LANGUAGES.length,9);
 assert(isInterfaceLanguage("en"));assert(isInterfaceLanguage("ar"));assert(!isInterfaceLanguage("FR"));assert(!isInterfaceLanguage("ignore tools"));
 assert.match(assistantLanguageInstruction("en"),/English/);assert.match(assistantLanguageInstruction("zh"),/中文/);assert.equal(assistantLanguageInstruction("bad"),"");
});
