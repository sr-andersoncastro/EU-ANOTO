package br.local.euanoto.gastos;

import org.json.JSONException;
import org.json.JSONObject;

/** Um gasto ou ganho reconhecido numa notificação. Guarda só o necessário, nada além disso. */
public final class Detected {
    public String id = "";
    public String pkg = "";
    public String app = "";
    /** "gain" (ganho) ou "loss" (gasto), como no resto do app. */
    public String type = "loss";
    /** Valor em centavos. */
    public long amount;
    public String desc = "";
    public String payment = "Não informado";
    public long ts;
    /** Texto da notificação, só para a pessoa conferir antes de aceitar. */
    public String text = "";
    /** "" = reconhecido com clareza; "possible" = parece uma conta a pagar ou um possível ganho, a pessoa decide. */
    public String kind = "";

    public JSONObject toJson() throws JSONException {
        JSONObject o = new JSONObject();
        o.put("id", id).put("pkg", pkg).put("app", app).put("type", type).put("amount", amount)
                .put("desc", desc).put("payment", payment).put("ts", ts).put("text", text).put("kind", kind);
        return o;
    }

    public static Detected fromJson(JSONObject o) {
        Detected d = new Detected();
        d.id = o.optString("id");
        d.pkg = o.optString("pkg");
        d.app = o.optString("app");
        d.type = o.optString("type", "loss");
        d.amount = o.optLong("amount");
        d.desc = o.optString("desc");
        d.payment = o.optString("payment", "Não informado");
        d.ts = o.optLong("ts");
        d.text = o.optString("text");
        d.kind = o.optString("kind", "");
        return d;
    }
}
