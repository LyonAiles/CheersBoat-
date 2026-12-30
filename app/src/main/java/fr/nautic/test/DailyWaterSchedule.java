package fr.nautic.test;

/** A deliberate new time is a new slot. Never replay a slot hours after opening. */
final class DailyWaterSchedule {
 static final long START_GRACE=90000L, PHASE_GRACE=30000L, INTERVAL=300000L;
 static String slot(String day,String time){return day+"@"+time;}
 static boolean inStartWindow(long now,long target){return now>=target&&now-target<=START_GRACE;}
 static boolean alreadyAttempted(String day,String time,String previous){return slot(day,time).equals(previous);}
 static long phaseTime(long actualStart,int phase){return actualStart+phase*INTERVAL;}
}
