package br.local.euanoto.gastos;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Fila de gastos detectados, aguardando a pessoa aceitar ou ignorar. Fica só neste aparelho. */
public final class Store {
    private static final String PREFS = "gastos_fila";
    private static final int MAX_PENDING = 200;
    private static final int MAX_SEEN = 400;
    private static final Object LOCK = new Object();

    private Store() {}

    private static SharedPreferences p(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public static boolean add(Context c, Detected d) {
        synchronized (LOCK) {
            SharedPreferences sp = p(c);
            try {
                JSONArray seen = new JSONArray(sp.getString("seen", "[]"));
                for (int i = 0; i < seen.length(); i++) if (d.id.equals(seen.optString(i))) return false;
                seen.put(d.id);
                JSONArray trimmedSeen = tail(seen, MAX_SEEN);
                JSONArray pend = new JSONArray(sp.getString("pending", "[]"));
                pend.put(d.toJson());
                sp.edit().putString("seen", trimmedSeen.toString())
                        .putString("pending", tail(pend, MAX_PENDING).toString()).apply();
                return true;
            } catch (JSONException e) {
                return false;
            }
        }
    }

    private static JSONArray tail(JSONArray a, int max) throws JSONException {
        if (a.length() <= max) return a;
        JSONArray r = new JSONArray();
        for (int i = a.length() - max; i < a.length(); i++) r.put(a.get(i));
        return r;
    }

    public static String pendingJson(Context c) {
        synchronized (LOCK) {
            return p(c).getString("pending", "[]");
        }
    }

    public static void remove(Context c, JSONArray ids) {
        synchronized (LOCK) {
            SharedPreferences sp = p(c);
            try {
                Set<String> drop = new HashSet<String>();
                for (int i = 0; i < ids.length(); i++) drop.add(ids.optString(i));
                JSONArray pend = new JSONArray(sp.getString("pending", "[]"));
                List<JSONObject> keep = new ArrayList<JSONObject>();
                for (int i = 0; i < pend.length(); i++) {
                    JSONObject o = pend.getJSONObject(i);
                    if (!drop.contains(o.optString("id"))) keep.add(o);
                }
                JSONArray out = new JSONArray();
                for (JSONObject o : keep) out.put(o);
                sp.edit().putString("pending", out.toString()).apply();
            } catch (JSONException ignored) {
            }
        }
    }

    // ---- apps monitorados ----
    public static boolean anyBills(Context c) {
        return p(c).getBoolean("any_bills", false);
    }

    public static void setAnyBills(Context c, boolean on) {
        p(c).edit().putBoolean("any_bills", on).apply();
    }

    public static boolean appEnabled(Context c, String pkg) {
        return !p(c).getStringSet("off", new HashSet<String>()).contains(pkg);
    }

    public static void setApp(Context c, String pkg, boolean on) {
        synchronized (LOCK) {
            SharedPreferences sp = p(c);
            Set<String> off = new HashSet<String>(sp.getStringSet("off", new HashSet<String>()));
            if (on) off.remove(pkg);
            else off.add(pkg);
            sp.edit().putStringSet("off", off).apply();
        }
    }
}
