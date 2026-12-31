package fr.nautic.test;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;

/** Reject publication, never the physical acquisition, when a condition is unverified. */
final class DailyWaterValidation {
 private final LinkedHashSet<String> reasons=new LinkedHashSet<>();
 void clear(){reasons.clear();}
 void reject(String reason){if(reason!=null&&!reason.isEmpty())reasons.add(reason);}
 void configuration(boolean biefSelected,double offset){
  if(!biefSelected)reject("Bief de Châtillon non sélectionné");
  if(!Double.isFinite(offset)||Math.abs(offset)>500)reject("Correction de hauteur manquante ou invalide");
 }
 void gps(boolean fresh,boolean inBief,boolean still,boolean requireStill){
  if(!fresh){reject("GPS récent indisponible");return;}
  if(!inBief)reject("Hors zone du bief de Châtillon");
  if(requireStill&&!still)reject("GPS ou arrêt non confirmé");
 }
 boolean valid(){return reasons.isEmpty();}
 List<String> reasons(){return new ArrayList<>(reasons);}
}
