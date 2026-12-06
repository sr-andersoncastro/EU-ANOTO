package br.local.euanoto.gastos;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * Lembretes de pagamento: avisa 2 dias antes, 1 dia antes e no dia do vencimento.
 * A lista (já sem o que foi pago) vem da tela; aqui só guardamos e agendamos os alarmes do Android.
 */
public final class Lembretes {
    private Lembretes() {}

    private static final String PREFS = "gastos_lembretes";
    private static final int[] OFFSETS = {2, 1, 0};
    private static final int MAX_ALARMS = 180;

    private static SharedPreferences p(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** items: [{id,title,amount(centavos),date "AAAA-MM-DD",kind}], hour: 0..23. */
    public static synchronized void schedule(Context c, JSONArray items, int hour) {
        p(c).edit().putString("items", items.toString()).putInt("hour", hour).apply();
        reschedule(c);
    }

    public static synchronized void reschedule(Context c) {
        Context app = c.getApplicationContext();
        AlarmManager am = (AlarmManager) app.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        SharedPreferences sp = p(app);
        // cancela os alarmes anteriores
        try {
            JSONArray old = new JSONArray(sp.getString("codes", "[]"));
            for (int i = 0; i < old.length(); i++) am.cancel(pending(app, old.getInt(i), null));
        } catch (Exception ignored) {
        }
        JSONArray codes = new JSONArray();
        try {
            JSONArray items = new JSONArray(sp.getString("items", "[]"));
            int hour = Math.max(0, Math.min(23, sp.getInt("hour", 9)));
            long now = System.currentTimeMillis(), horizon = now + 90L * 86400000L;
            int count = 0;
            for (int i = 0; i < items.length() && count < MAX_ALARMS; i++) {
                JSONObject it = items.getJSONObject(i);
                String date = it.optString("date");
                if (date.length() != 10) continue;
                int y = Integer.parseInt(date.substring(0, 4)), m = Integer.parseInt(date.substring(5, 7)) - 1, d = Integer.parseInt(date.substring(8, 10));
                for (int off : OFFSETS) {
                    Calendar t = Calendar.getInstance();
                    t.clear();
                    t.set(y, m, d - off, hour, 0, 0);
                    long at = t.getTimeInMillis();
                    if (at <= now || at > horizon) continue;
                    int code = (it.optString("id") + "|" + date + "|" + off).hashCode();
                    Intent extra = new Intent();
                    extra.putExtra("title", it.optString("title"));
                    extra.putExtra("amount", it.optLong("amount"));
                    extra.putExtra("date", date);
                    extra.putExtra("off", off);
                    extra.putExtra("kind", it.optString("kind"));
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(app, code, extra));
                    codes.put(code);
                    count++;
                    if (count >= MAX_ALARMS) break;
                }
            }
        } catch (Exception ignored) {
        }
        sp.edit().putString("codes", codes.toString()).apply();
    }

    private static PendingIntent pending(Context c, int code, Intent extras) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction("br.local.euanoto.gastos.LEMBRETE." + code);
        if (extras != null) i.putExtras(extras);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
