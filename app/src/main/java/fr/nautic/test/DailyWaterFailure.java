package fr.nautic.test;
import java.net.*;
/** Translate observed protocol and transport failures without inventing a diagnosis. */
final class DailyWaterFailure {
 static String sensor(String state){
  switch(state){
   case "WIFI": return "Wi-Fi du sondeur indisponible";
   case "SEARCH": return "Sondeur introuvable sur le Wi-Fi";
   case "BUSY": return "Sondeur occupé";
   case "MASTER": return "Mode maître du sondeur non initialisé";
   case "WAIT": return "Sondeur reconnu, aucune mesure reçue";
   case "NO_ECHO": return "Aucun écho exploitable";
   case "LOST": return "Liaison sondeur interrompue";
   case "RETRY": return "Liaison sondeur indisponible";
   case "FORMAT": return "Format de réponse du sondeur non reconnu";
   case "OPTIONS": return "Réglages du sondeur refusés";
   default: return "Aucune mesure réelle du sondeur";
  }
 }
 static String transmission(Exception error){
  if(error instanceof UnknownHostException)return "Serveur introuvable (DNS)";
  if(error instanceof SocketTimeoutException)return "Délai de connexion ou de réponse dépassé";
  if(error instanceof ConnectException||error instanceof NoRouteToHostException)return "Connexion au serveur impossible";
  String message=error.getMessage();
  if(message!=null&&message.matches("HTTP [0-9]{3}"))return "Serveur : "+message;
  return "Erreur de connexion ou de réponse serveur";
 }
}
