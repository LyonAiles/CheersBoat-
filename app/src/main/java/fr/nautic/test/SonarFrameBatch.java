package fr.nautic.test;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;

/** Short transport batching only: no averaging or value-based deduplication. */
final class SonarFrameBatch implements AutoCloseable {
 interface Receiver {void accept(List<Sample> samples);}
 static final class Sample {
  final SonarPhoneProtocol.Reading reading;final long time;
  Sample(SonarPhoneProtocol.Reading reading,long time){this.reading=reading;this.time=time;}
 }
 private final ArrayDeque<Sample> pending=new ArrayDeque<>();
 private final ScheduledExecutorService executor=Executors.newSingleThreadScheduledExecutor(r->{Thread t=new Thread(r,"nautic-sonar-delivery");t.setDaemon(true);return t;});
 private final Receiver consumer;private final long delay;
 private Sample overflowMinimum;
 private ScheduledFuture<?> task;private boolean closed;private long dropped;
 SonarFrameBatch(Receiver consumer){this(consumer,16);}
 SonarFrameBatch(Receiver consumer,long delay){this.consumer=consumer;this.delay=delay;}
 synchronized void add(SonarPhoneProtocol.Reading reading,long time){
  if(closed)return;
  if(pending.size()>=256){Sample old=pending.removeFirst();dropped++;if(old.reading.hasEcho&&(overflowMinimum==null||old.reading.rangeMetres<overflowMinimum.reading.rangeMetres))overflowMinimum=old;}
  pending.addLast(new Sample(reading,time));
  if(task==null)task=executor.schedule(this::flush,delay,TimeUnit.MILLISECONDS);
 }
 synchronized long dropped(){return dropped;}
 synchronized void flush(){
  if(task!=null)task.cancel(false);task=null;
  if(closed||pending.isEmpty())return;
  List<Sample> samples=new ArrayList<>();if(overflowMinimum!=null){samples.add(overflowMinimum);overflowMinimum=null;dropped--;}samples.addAll(pending);pending.clear();consumer.accept(samples);
 }
 @Override public synchronized void close(){closed=true;pending.clear();overflowMinimum=null;if(task!=null)task.cancel(false);task=null;executor.shutdownNow();}
}
