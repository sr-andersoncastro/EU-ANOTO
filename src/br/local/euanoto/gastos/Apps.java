package br.local.euanoto.gastos;

/** Aplicativos de banco e carteira que o app pode ler. Qualquer outro app é ignorado na hora. */
public final class Apps {
    private Apps() {}

    public static final String[][] KNOWN = {
            {"com.nu.production", "Nubank"},
            {"br.com.intermedium", "Banco Inter"},
            {"com.itau", "Itaú"},
            {"com.bradesco", "Bradesco"},
            {"br.com.bb.android", "Banco do Brasil"},
            {"br.com.gabba.Caixa", "Caixa"},
            {"br.com.santander.way", "Santander"},
            {"com.mercadopago.wallet", "Mercado Pago"},
            {"com.picpay", "PicPay"},
            {"com.c6bank.app", "C6 Bank"},
            {"br.com.uol.ps.myaccount", "PagBank"},
            {"io.cloudwalk.infinitepaydash", "InfinitePay"},
            {"com.google.android.apps.walletnfcrel", "Google Carteira"},
            {"com.samsung.android.spay", "Samsung Wallet"},
            {"com.google.android.apps.messaging", "Mensagens (SMS)"},
            {"com.samsung.android.messaging", "Mensagens Samsung (SMS)"}
    };

    public static String nameOf(String pkg) {
        for (String[] a : KNOWN) if (a[0].equals(pkg)) return a[1];
        // Variações do app da InfinitePay (CloudWalk) também contam.
        if (pkg != null && (pkg.startsWith("io.cloudwalk.infinitepay") || pkg.contains("infinitepay"))) return "InfinitePay";
        return null;
    }
}
