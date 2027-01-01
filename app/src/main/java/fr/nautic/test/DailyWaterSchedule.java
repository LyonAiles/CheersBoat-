package fr.nautic.test;

import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;

/** A deliberate new time is a new slot. Never replay a slot hours after opening. */
final class DailyWaterSchedule {
 static final long START_GRACE=90000L, WINDOW=30000L, RAPID_INTERVAL=2*60*60*1000L, RETRY_INTERVAL=10*60*1000L;
 static String slot(String day,String time){return day+"@"+time;}
 static boolean inStartWindow(long now,long target){return now>=target&&now-target<=START_GRACE;}
 static boolean alreadyAttempted(String day,String time,String previous){return slot(day,time).equals(previous);}
 static final class Slot {
  final long at;final String day,time,key;final boolean primary;
  Slot(long at,String configured){
   this.at=at;Calendar c=local(at);
   day=String.format(Locale.ROOT,"%04d-%02d-%02d",c.get(Calendar.YEAR),c.get(Calendar.MONTH)+1,c.get(Calendar.DAY_OF_MONTH));
   time=String.format(Locale.ROOT,"%02d:%02d",c.get(Calendar.HOUR_OF_DAY),c.get(Calendar.MINUTE));
   key=slot(day,time);primary=time.equals(configured);
  }
 }
 private static Calendar local(long now){Calendar c=Calendar.getInstance(TimeZone.getTimeZone("Europe/Paris"));c.setTimeInMillis(now);return c;}
 private static long following(long at,boolean rapid){
  if(rapid)return at+RAPID_INTERVAL;
  Calendar c=local(at);c.add(Calendar.DATE,1);return c.getTimeInMillis();
 }
 // Extra readings run every two hours on the selected time's clock grid.
 // Never replay an old slot: use the current one only inside its grace period.
 static Slot plan(long now,String configured,boolean rapid,String attemptedSlot){
  Calendar c=local(now);
  c.set(Calendar.HOUR_OF_DAY,Integer.parseInt(configured.substring(0,2)));
  c.set(Calendar.MINUTE,Integer.parseInt(configured.substring(3,5)));c.set(Calendar.SECOND,0);c.set(Calendar.MILLISECOND,0);
  long base=c.getTimeInMillis(),at=base;
  if(rapid){
   at=base+Math.floorDiv(now-base,RAPID_INTERVAL)*RAPID_INTERVAL;
   if(now-at>START_GRACE)at+=RAPID_INTERVAL;
  }else if(now>=base&&now-base>START_GRACE){at=following(base,false);}
  else if(now<base){
   Calendar yesterday=(Calendar)c.clone();yesterday.add(Calendar.DATE,-1);
   if(inStartWindow(now,yesterday.getTimeInMillis()))at=yesterday.getTimeInMillis();
  }
  Slot candidate=new Slot(at,configured);
  if(candidate.key.equals(attemptedSlot))candidate=new Slot(following(at,rapid),configured);
  return candidate;
 }
 // Keep ordinary slots intact. An unstable observation schedules its own
 // future slot, rounded up to a minute and never replayed hours later.
 static long retryAt(long now){return Math.floorDiv(now+RETRY_INTERVAL+59999L,60000L)*60000L;}
 static Slot withRetry(Slot normal,long retry,String configured,String attempted){
  if(retry<=0)return normal;
  Slot candidate=new Slot(retry,configured);
  return retry<=normal.at&&!candidate.key.equals(attempted)?candidate:normal;
 }
 static long nextCheck(long now,long target,boolean attempted,boolean measuring){
  if(measuring||!attempted&&now>=target-120000&&now<=target+START_GRACE)return now+1000;
  if(!attempted&&now<target-120000)return Math.min(now+30000,target-120000);
  return now+30000;
 }
 static boolean windowFinished(long started,long now){return now-started>=WINDOW;}
}
