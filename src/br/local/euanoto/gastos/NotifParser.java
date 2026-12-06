package br.local.euanoto.gastos;

import java.text.Normalizer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Transforma o texto de uma notificação de banco em um gasto ou ganho.
 * Java puro (sem Android) para poder ser testado no computador.
 * Na dúvida, devolve null: é melhor perder um aviso do que lançar um valor errado.
 */
public final class NotifParser {
    private NotifParser() {}

    private static final Pattern MONEY = Pattern.compile(
            "R\\$\\s?(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:,\\d{1,2})?)");

    /** Mensagens que nunca são movimentação (ofertas, códigos, faturas, etc.). */
    private static final String[] HARD_BLOCK = {
            "sua fatura", "fatura fechada", "fatura fechou", "fatura vence", "fatura disponivel",
            "vencimento", "vence em", "vence hoje", "vence amanha", "oferta", "simule", "pre-aprovad",
            "pre aprovad", "emprestimo", "credito pessoal", "codigo", "senha", "token", "convite",
            "lembrete", "ganhe ", "indique", "sorteio", "cupom", "desconto"};
    /** Só bloqueiam se não houver uma frase clara de compra/recebimento. */
    private static final String[] SOFT_BLOCK = {"limite", "cashback", "rendimento", "investimento", "saldo"};

    private static final String[] GAIN_STRONG = {
            "voce recebeu", "pix recebido", "recebeu um pix", "recebeu uma transferencia",
            "transferencia recebida", "te enviou", "enviou um pix para voce", "te pagou",
            "pagamento recebido", "dinheiro recebido", "ted recebida", "doc recebido",
            "recebeu pix", "pix recebida", "pix creditado", "credito pix", "recebemos seu pix",
            "recebemos um pix", "recebimento de pix", "recebimento pix", "pix na conta"};
    private static final String[] LOSS = {
            "compra aprovada", "compra no debito", "compra no credito", "compra realizada",
            "compra efetuada", "compra no cartao", "compra de", "voce pagou", "pagamento realizado",
            "pagamento efetuado", "pagamento confirmado", "pagamento aprovado", "pix enviado",
            "pix realizado", "pix efetuado", "voce enviou", "transferencia enviada",
            "transferencia realizada", "transferencia efetuada", "enviou um pix", "debito em conta",
            "debito automatico", "recebeu seu pix", "recebeu o seu pix", "recebeu sua transferencia", "saque", "boleto pago", "pagamento de boleto", "pagamento de conta",
            "recarga", "voce transferiu"};
    private static final String[] GAIN_WEAK = {"recebeu", "recebido", "deposito", "credito em conta", "salario"};

    public static String norm(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return n.toLowerCase().replaceAll("\\s+", " ").trim();
    }

    /** Igual a norm(), mas sem juntar espaços: o tamanho não muda e as posições batem com o original. */
    static String normKeep(String s) {
        StringBuilder b = new StringBuilder(s.length());
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isWhitespace(c)) {
                b.append(' ');
                continue;
            }
            String d = Normalizer.normalize(String.valueOf(c), Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
            b.append(d.isEmpty() ? String.valueOf(c).toLowerCase() : d.substring(0, 1).toLowerCase());
        }
        return b.toString();
    }

    private static int firstIndex(String text, String[] words) {
        int best = -1;
        for (String w : words) {
            int i = text.indexOf(w);
            if (i >= 0 && (best < 0 || i < best)) best = i;
        }
        return best;
    }

    private static boolean has(String text, String[] words) {
        return firstIndex(text, words) >= 0;
    }

    static long cents(String v) {
        String s = v.replace(".", "");
        String[] p = s.split(",");
        long reais = Long.parseLong(p[0]);
        long c = 0;
        if (p.length > 1) {
            String f = p[1];
            if (f.length() == 1) f += "0";
            c = Long.parseLong(f);
        }
        return reais * 100 + c;
    }

    /** @return o gasto/ganho reconhecido, ou null se o texto não for uma movimentação clara. */
    public static Detected parse(String title, String body, long ts) {
        String original = ((title == null ? "" : title) + ". " + (body == null ? "" : body)).trim();
        String n = normKeep(original);
        if (n.isEmpty() || n.indexOf("r$") < 0) return null;
        if (has(n, HARD_BLOCK)) return null;

        String type;
        int kw;
        int gs = firstIndex(n, GAIN_STRONG);
        int ls = firstIndex(n, LOSS);
        if (gs >= 0) {
            type = "gain";
            kw = gs;
        } else if (ls >= 0) {
            type = "loss";
            kw = ls;
        } else {
            int gw = firstIndex(n, GAIN_WEAK);
            if (gw < 0) return null;
            type = "gain";
            kw = gw;
        }
        boolean clear = gs >= 0 || ls >= 0;
        if (!clear && has(n, SOFT_BLOCK)) return null;

        // Pega o valor mais perto de uma frase de movimentação (de preferência logo depois dela)
        // e ignora valores que vêm logo depois de "limite" ou "saldo".
        String[] kws = "gain".equals(type) ? concat(GAIN_STRONG, GAIN_WEAK) : LOSS;
        Matcher m = MONEY.matcher(original);
        long best = -1;
        int bestScore = Integer.MAX_VALUE, bestStart = -1, bestEnd = -1;
        while (m.find()) {
            long c;
            try {
                c = cents(m.group(1));
            } catch (NumberFormatException e) {
                continue;
            }
            if (c <= 0) continue;
            String before = n.substring(Math.max(0, m.start() - 22), m.start());
            if (before.contains("limite") || before.contains("saldo") || before.contains("fatura")) continue;
            int score = Integer.MAX_VALUE;
            for (String k : kws) {
                int from = 0, i;
                while ((i = n.indexOf(k, from)) >= 0) {
                    int sc = m.start() >= i ? m.start() - i : (i - m.start()) + 1000;
                    if (sc < score) score = sc;
                    from = i + 1;
                }
            }
            if (score < bestScore) {
                bestScore = score;
                best = c;
                bestStart = m.start();
                bestEnd = m.end();
            }
        }
        if (best <= 0 || best > 100_000_000L) return null; // até R$ 1.000.000,00

        Detected d = new Detected();
        d.type = type;
        d.amount = best;
        d.ts = ts;
        d.payment = payment(n);
        d.desc = describe(original, title, bestStart, bestEnd, type);
        d.text = original.length() > 300 ? original.substring(0, 300) : original;
        return d;
    }

    private static String[] concat(String[] a, String[] b) {
        String[] r = new String[a.length + b.length];
        System.arraycopy(a, 0, r, 0, a.length);
        System.arraycopy(b, 0, r, a.length, b.length);
        return r;
    }

    private static String payment(String n) {
        if (n.contains("pix")) return "Pix";
        if (n.contains("credito") && !n.contains("credito em conta")) return "Cartão de crédito";
        if (n.contains("debito")) return "Cartão de débito";
        if (n.contains("boleto") || n.contains("transferencia") || n.contains(" ted") || n.contains(" doc")) return "Transferência";
        return "Não informado";
    }

    private static final Pattern AFTER = Pattern.compile(
            "^\\s*(?:(?:aprovad[ao]|realizad[ao]|efetuad[ao]|confirmad[ao]|feit[ao])\\s+)?\\b(?:em|no|na|para|pra|ao|à|a)\\b\\s+(.+?)(?=\\s+(?:com|no cartão|no cartao|no débito|no debito|no crédito|no credito|via|foi|às|as|hoje|\\d{2}/\\d{2})\\b|[.!,;\\n]|$)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern BEFORE = Pattern.compile(
            "(?:compra|pagamento|pix|transfer[eê]ncia)[^.]*?\\b(?:em|no|na|para)\\s+([^.]+?)\\s*(?:\\b(?:no valor|valor|por|de)\\b\\s*)?(?:R\\$|$)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern GAIN_FROM = Pattern.compile(
            "\\b(?:de|por)\\s+([\\p{Lu}][\\p{L}'.-]*(?:\\s+[\\p{L}'.-]+){0,5})",
            Pattern.UNICODE_CASE);
    private static final Pattern GAIN_BEFORE = Pattern.compile(
            "(?:recebid[oa]|recebeu[^.]*?)\\s+de\\s+([\\p{Lu}][\\p{L}'.-]*(?:\\s+[\\p{L}'.-]+){0,5}?)\\s*(?:no valor|valor|R\\$|[.,;]|$)",
            Pattern.UNICODE_CASE);
    private static final Pattern GAIN_SENDER = Pattern.compile(
            "^(?:.*?\\.\\s+)?([\\p{Lu}][\\p{L}'.-]*(?:\\s+[\\p{L}'.-]+){0,5}?)\\s+(?i:te enviou|enviou um pix|enviou|te pagou)",
            Pattern.UNICODE_CASE);

    private static String describe(String original, String title, int start, int end, String type) {
        String after = end <= original.length() ? original.substring(end) : "";
        String found = null;
        if ("loss".equals(type)) {
            Matcher a = AFTER.matcher(after);
            if (a.find()) found = a.group(1);
            if (found == null) {
                Matcher b = BEFORE.matcher(original.substring(0, Math.min(original.length(), end)));
                if (b.find()) found = b.group(1);
            }
        } else {
            Matcher s = GAIN_SENDER.matcher(original);
            if (s.find()) found = s.group(1);
            if (found == null) {
                Matcher gb = GAIN_BEFORE.matcher(original.substring(0, Math.min(original.length(), end)));
                if (gb.find()) found = gb.group(1);
            }
            if (found == null) {
                Matcher f = GAIN_FROM.matcher(after);
                if (f.find()) found = f.group(1);
            }
        }
        if (found == null || found.trim().length() < 2) {
            found = title == null ? "" : title;
        }
        found = found.replaceAll("[\\s.,;:!-]+$", "").replaceAll("\\s+", " ").trim();
        if (found.length() > 60) found = found.substring(0, 60).trim();
        return found;
    }
}
