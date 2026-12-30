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
 @Test public void ninetySecondGraceNeverCatchesUpHoursLater(){
  long target=1000000;
  assertFalse(DailyWaterSchedule.inStartWindow(target-1,target));
  assertTrue(DailyWaterSchedule.inStartWindow(target+60000,target));
  assertFalse(DailyWaterSchedule.inStartWindow(target+90001,target));
  assertFalse(DailyWaterSchedule.inStartWindow(target+3600000,target));
  assertEquals(target+60000+300000,DailyWaterSchedule.phaseTime(target+60000,1));
  assertEquals(target+60000+600000,DailyWaterSchedule.phaseTime(target+60000,2));
 }
}
