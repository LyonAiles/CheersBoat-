package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class PhoneVoicePhraseTest {
 @Test public void onlyExactCompleteFrenchCommands(){
  assertEquals(PhoneVoicePhrase.Command.CALL_CREW,PhoneVoicePhrase.parse("Appeler le mousse"));
  assertEquals(PhoneVoicePhrase.Command.CALL_CREW,PhoneVoicePhrase.parse("APPELEZ LE MOUSSE !"));
  assertEquals(PhoneVoicePhrase.Command.HANG_UP,PhoneVoicePhrase.parse("Raccrocher le téléphone."));
  assertEquals(PhoneVoicePhrase.Command.HANG_UP,PhoneVoicePhrase.parse("Raccrochez le telephone"));
  for(String phrase:new String[]{null,"","mousse","Appeler le mousse maintenant","Ne pas appeler le mousse","Il a dit raccrocher le téléphone","Raccrocher","Appeler 112","Appeler le mousse et raccrocher le téléphone"})
   assertEquals(PhoneVoicePhrase.Command.NONE,PhoneVoicePhrase.parse(phrase));
 }
}
