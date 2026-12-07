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
            {"br.com.bancopan.cartoes", "Banco PAN"},
            {"com.btg.pactual.banking", "BTG Pactual"},
            {"br.com.neon", "Neon"},
            {"com.recarga.recarga", "RecargaPay"},
            {"br.com.bradesco.next", "Next"},
            {"com.revolut.revolut", "Revolut"},
            {"com.transferwise.android", "Wise"},
            {"com.google.android.apps.walletnfcrel", "Google Carteira"},
            {"com.samsung.android.spay", "Samsung Wallet"},
            {"com.google.android.apps.messaging", "Mensagens (SMS)"},
            {"com.samsung.android.messaging", "Mensagens Samsung (SMS)"}
    };

    private static final String[][] FUZZY = {
            {"infinitepay", "InfinitePay"}, {"bancopan", "Banco PAN"}, {"btgpactual", "BTG Pactual"},
            {"sofisa", "Banco Sofisa Direto"}, {"sicredi", "Sicredi"}, {"sicoob", "Sicoob"}, {"banrisul", "Banrisul"}, {"safra", "Banco Safra"}, {"stone", "Stone"}, {"ailos", "Ailos"}, {"unicred", "Unicred"}, {"bancodobrasil", "Banco do Brasil"}, {"digio", "Digio"}, {"agibank", "Agibank"},
            {"bancobari", "Banco Bari"}, {"bmgbank", "Banco BMG"}, {"recargapay", "RecargaPay"},
            {"99pay", "99Pay"}, {"br.com.xp.", "Banco XP"}, {"com.xp.", "Banco XP"},
            {"br.com.bv.", "Banco BV"}, {"bancobv", "Banco BV"}
    };

    public static String nameOf(String pkg) {
        for (String[] a : KNOWN) if (a[0].equals(pkg)) return a[1];
        // Bancos cujo nome de pacote não foi confirmado: reconhece por um trecho do nome.
        if (pkg != null) {
            String l = pkg.toLowerCase();
            for (String[] f : FUZZY) if (l.contains(f[0])) return f[1];
        }
        return null;
    }
}
