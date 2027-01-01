package fr.nautic.test;
import org.junit.Test;
import static org.junit.Assert.*;
public class DailyWaterScheduleTest {
 @Test public void sameDayNewTimeCanRetryButSameSlotCannot(){
  String day="2026-12-30",first=DailyWaterSchedule.slot(day,"18:00");
  assertTrue(DailyWaterSchedule.alreadyAttempted(day,"18:00",first));
  assertFalse(DailyWaterSchedule.alreadyAttempted(day,"18:15",first));
  assertFalse(DailyWaterSchedule.alreadyAttempted("2026-12-31","18:00",first));
 }
 @Test public void clockSchedulesExactPreflightAndActiveSampling(){
  long target=1000000;
  assertEquals(target-120000,DailyWaterSchedule.nextCheck(target-120500,target,false,false));
  assertEquals(target-119000,DailyWaterSchedule.nextCheck(target-120000,target,false,false));
  assertEquals(target+1000,DailyWaterSchedule.nextCheck(target,target,false,false));
  assertEquals(target+31000,DailyWaterSchedule.nextCheck(target+30000,target,true,true));
  assertEquals(target+120001,DailyWaterSchedule.nextCheck(target+90001,target,false,false));
 }
 @Test public void ninetySecondGraceNeverCatchesUpHoursLater(){
  long target=1000000;
  assertFalse(DailyWaterSchedule.inStartWindow(target-1,target));
  assertTrue(DailyWaterSchedule.inStartWindow(target+60000,target));
  assertFalse(DailyWaterSchedule.inStartWindow(target+90001,target));
  assertFalse(DailyWaterSchedule.inStartWindow(target+3600000,target));
  assertFalse(DailyWaterSchedule.windowFinished(target,target+29999));
  assertTrue(DailyWaterSchedule.windowFinished(target,target+30000));
 }
 private long at(int day,int hour,int minute){
  java.util.Calendar c=java.util.Calendar.getInstance(java.util.TimeZone.getTimeZone("Europe/Paris"));c.clear();c.set(2026,11,day,hour,minute);return c.getTimeInMillis();
 }
 @Test public void rapidProtectionUsesTwoHourSlotsAndOnlyOnePrimarySlot(){
  long t=at(30,18,0);
  DailyWaterSchedule.Slot first=DailyWaterSchedule.plan(t,"18:00",true,"");
  assertTrue(first.primary);assertEquals(t,first.at);
  DailyWaterSchedule.Slot next=DailyWaterSchedule.plan(t+1000,"18:00",true,first.key);
  assertFalse(next.primary);assertEquals(at(30,20,0),next.at);
  DailyWaterSchedule.Slot midnight=DailyWaterSchedule.plan(at(30,23,30),"18:00",true,next.key);
  assertEquals(at(31,0,0),midnight.at);assertEquals("2026-12-31",midnight.day);
  assertFalse(midnight.primary);
 }
 @Test public void noCatchupBetweenSlotsAndReturnToDailyWhenDepthRecovers(){
  assertEquals(at(30,20,0),DailyWaterSchedule.plan(at(30,18,15),"18:00",true,"").at);
  assertEquals(at(31,18,0),DailyWaterSchedule.plan(at(30,20,15),"18:00",false,"").at);
  assertEquals(at(30,18,0),DailyWaterSchedule.plan(at(30,17,59),"18:00",false,"").at);
  assertEquals(at(30,16,8),DailyWaterSchedule.plan(at(30,16,7),"18:08",true,"").at);
 }
 @Test public void unstableReadingRearmsTenMinutesLaterWithoutReplacingOrdinarySlot(){
  long now=at(30,18,0)+30000;
  long retry=DailyWaterSchedule.retryAt(now);
  assertEquals(at(30,18,11),retry);
  DailyWaterSchedule.Slot normal=DailyWaterSchedule.plan(now,"18:00",true,"2026-12-30@18:00");
  assertEquals(retry,DailyWaterSchedule.withRetry(normal,retry,"18:00","2026-12-30@18:00").at);
  assertEquals(normal.at,DailyWaterSchedule.withRetry(normal,retry,"18:00","2026-12-30@18:11").at);
  assertEquals(normal.at,DailyWaterSchedule.withRetry(normal,normal.at+60000,"18:00","").at);
 }
}
