package fr.nautic.test;

import android.content.Context;
import android.content.res.ColorStateList;

import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.widget.Button;
import android.widget.TextView;

/** Nautic's compact marine console palette, independent of the system button tint. */
final class NauticPhoneTheme {
 static final int INK=0xff031320, DEEP=0xff082a3a, PANEL=0xff0b3145, CYAN=0xff78d3e2, TEXT=0xffe6f8fc, MUTED=0xffa4cbd4;
 static final int BLUE=0xff16485d, GREEN=0xff146d58, RED=0xff9b2838;
 static int dp(Context c,int n){return Math.round(n*c.getResources().getDisplayMetrics().density);}
 static GradientDrawable background(){
  return new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{DEEP,INK,0xff020b17});
 }
 static GradientDrawable surface(Context c,int fill,int outline,int radius){
  GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(c,radius));d.setStroke(dp(c,1),outline);return d;
 }
 static void style(Button b,int color,int size){
  Context c=b.getContext();int outline=color==RED?0xfffa9ca6:color==GREEN?0xff8ce6c3:0xff478aa0;
  b.setBackgroundTintList(null);b.setStateListAnimator(null);b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x38ffffff),surface(c,color,outline,20),null));
  b.setTextColor(TEXT);b.setTextSize(size);b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);b.setAllCaps(false);b.setGravity(Gravity.CENTER);b.setPadding(dp(c,4),dp(c,6),dp(c,4),dp(c,6));b.setMinHeight(dp(c,48));b.setMinimumHeight(dp(c,48));
 }
 static TextView label(Context c,String value,int size,int color){
  TextView t=new TextView(c);t.setText(value);t.setTextColor(color);t.setTextSize(size);t.setGravity(Gravity.CENTER);t.setPadding(dp(c,4),dp(c,3),dp(c,4),dp(c,3));return t;
 }
}
