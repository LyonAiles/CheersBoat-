package fr.nautic.test;

import android.content.Context;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

/** Native captions use the WebView's language preference and shared catalogue. */
final class NauticLanguage {
    private NauticLanguage() {}
    private static volatile Map<String,JSONObject> captions;
    private static synchronized Map<String,JSONObject> load(Context context) {
        if (captions != null) return captions;
        Map<String,JSONObject> found = new HashMap<>();
        boolean inCaptions = false;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                context.getAssets().open("nautic-object-numbers.js"), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String row = line.trim();
                if (row.equals("const uiRecords=[")) { inCaptions = true; continue; }
                if (!inCaptions) continue;
                if (row.equals("];")) break;
                if (!row.startsWith("{")) continue;
                if (row.endsWith(",")) row = row.substring(0, row.length()-1);
                JSONObject text = new JSONObject(row).optJSONObject("translations");
                if (text != null && text.has("fr")) found.put(text.getString("fr"), text);
            }
        } catch (Exception ignored) { /* Native callers retain reviewed fallbacks. */ }
        captions = found;
        return captions;
    }
    static String text(Context context, String fr) {
        return text(context, fr, fr, fr);
    }
    static String text(Context context, String fr, String en) {
        return text(context, fr, en, fr);
    }
    static String text(Context context, String fr, String en, String nl) {
        String language = context.getSharedPreferences("nautic_settings", Context.MODE_PRIVATE)
                .getString("nautic-language", "fr");
        if ("fr".equals(language)) return fr;
        JSONObject row = load(context).get(fr);
        if (row != null && row.has(language)) return row.optString(language,fr);
        return "en".equals(language) ? en : "nl".equals(language) ? nl : fr;
    }
}
