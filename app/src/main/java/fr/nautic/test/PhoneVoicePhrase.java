package fr.nautic.test;

import java.text.Normalizer;
import java.util.Locale;

/** Match only the two complete French instructions, not a fragment of speech. */
final class PhoneVoicePhrase {
 enum Command {NONE,CALL_CREW,HANG_UP}
 static Command parse(String raw){
  if(raw==null)return Command.NONE;
  String phrase=Normalizer.normalize(raw,Normalizer.Form.NFD).replaceAll("\\p{M}+","")
   .toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+"," ").trim();
  if("appeler le mousse".equals(phrase)||"appelez le mousse".equals(phrase))return Command.CALL_CREW;
  if("raccrocher le telephone".equals(phrase)||"raccrochez le telephone".equals(phrase))return Command.HANG_UP;
  return Command.NONE;
 }
}
