package fr.nautic.test;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Extract protocol status only, never expose exception text containing an authenticated URI. */
final class CameraRtspFailure {
 private static final Pattern STATUS=Pattern.compile("(?i)(?:RTSP/1\\.0\\s+|(?:OPTIONS|DESCRIBE|SETUP|PLAY)\\s+(?:failed\\s*[:=]?\\s*)?|(?:response|status(?: code)?)\\s*[:=]?\\s*|failed\\s*[:=]\\s*)(401|403|404|408|454|461|500|503)\\b");
 static int status(Throwable error){
  for(Throwable cause=error;cause!=null;cause=cause.getCause()){
   String message=cause.getMessage();if(message==null)continue;Matcher m=STATUS.matcher(message);if(m.find())return Integer.parseInt(m.group(1));
  }return 0;
 }
 static boolean authentication(int status){return status==401||status==403;}
}
