package fr.nautic.test;

import android.content.Context;

/** Native captions use the same local preference as the WebView catalogue. */
final class NauticLanguage {
    private NauticLanguage() {}
    static String text(Context context, String fr, String en) {
        return text(context, fr, en, fr);
    }
    static String text(Context context, String fr, String en, String nl) {
        String language = context.getSharedPreferences("nautic_settings", Context.MODE_PRIVATE)
                .getString("nautic-language", "fr");
        return "en".equals(language) ? en : "nl".equals(language) ? nl : fr;
    }
}
