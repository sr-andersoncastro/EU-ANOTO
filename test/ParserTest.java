import br.local.euanoto.gastos.Detected;
import br.local.euanoto.gastos.NotifParser;

/** Teste simples (sem JUnit): java -cp ... ParserTest. Sai com erro se algo falhar. */
public class ParserTest {
    static int fails = 0;

    static void ok(String title, String body, String type, long cents, String descContains, String pay) {
        Detected d = NotifParser.parse(title, body, 0);
        String label = title + " | " + body;
        if (d == null) { System.out.println("FALHOU (nada lido): " + label); fails++; return; }
        boolean good = d.type.equals(type) && d.amount == cents
                && (descContains == null || d.desc.toLowerCase().contains(descContains.toLowerCase()))
                && (pay == null || d.payment.equals(pay));
        System.out.println((good ? "ok     " : "FALHOU ") + d.type + " " + d.amount + " [" + d.desc + "] " + d.payment + "  <- " + label);
        if (!good) fails++;
    }

    static void none(String title, String body) {
        Detected d = NotifParser.parse(title, body, 0);
        System.out.println((d == null ? "ok     ignorado" : "FALHOU leu: " + d.type + " " + d.amount) + "  <- " + title + " | " + body);
        if (d != null) fails++;
    }

    static void poss(String title, String body, String type, long cents, String descContains) {
        Detected d = NotifParser.parseAny(title, body, 0);
        String label = title + " | " + body;
        boolean good = d != null && "possible".equals(d.kind) && d.type.equals(type) && d.amount == cents
                && (descContains == null || d.desc.toLowerCase().contains(descContains.toLowerCase()));
        System.out.println((good ? "ok     possível " : "FALHOU possível ") + (d == null ? "(nada)" : d.type + " " + d.amount + " [" + d.desc + "] " + d.kind) + "  <- " + label);
        if (!good) fails++;
    }

    static void notPoss(String title, String body) {
        Detected d = NotifParser.parsePossible(title, body, 0);
        System.out.println((d == null ? "ok     não sugere" : "FALHOU sugeriu: " + d.desc) + "  <- " + title + " | " + body);
        if (d != null) fails++;
    }

    public static void main(String[] a) {
        poss("Você tem um novo boleto", "COMPANHIA ESTADUAL DE DISTRIBUICAO DE ENERGIA - R$ 353,71", "loss", 35371, "Conta de luz");
        poss("Você tem um novo boleto", "COMPANHIA ESTADUAL DE DISTRIBUICAO DE ENERGIA - R$ 353,71", "loss", 35371, "Companhia estadual");
        poss("Você tem um novo boleto", "ESCOLA MUNICIPAL LTDA - R$ 1.200,00", "loss", 120000, "Mensalidade");
        ok("InfinitePay", "Você pagou R$ 45,90 em MERCADO EXTRA com o cartão", "loss", 4590, "MERCADO EXTRA", null);
        ok("InfinitePay", "Pagamento de R$ 89,90 realizado", "loss", 8990, null, null);
        ok("Transferência", "Transferência de R$ 70,00 enviada", "loss", 7000, null, null);
        ok("InfinitePay", "Você recebeu um pagamento de R$ 150,00", "gain", 15000, null, null);
        ok("Compra aprovada", "Compra de R$ 45,90 aprovada em MERCADO EXTRA no cartão de crédito.", "loss", 4590, "MERCADO EXTRA", "Cartão de crédito");
        ok("Compra no débito aprovada", "R$ 1.234,56 em POSTO IPIRANGA", "loss", 123456, "POSTO IPIRANGA", "Cartão de débito");
        ok("Nubank", "Compra aprovada no cartão final 1234: R$ 89,90 em AMERICANAS.", "loss", 8990, null, "Cartão de crédito");
        ok("Itaú", "Compra parcelada em 3x de R$ 100,00 em MAGAZINE LUIZA aprovada.", "loss", 10000, null, "Cartão de crédito");
        ok("Banco", "Compra no crédito aprovada: R$ 52,00 em PADARIA CENTRAL", "loss", 5200, null, "Cartão de crédito");
        ok("Pix no crédito", "Você fez um Pix no crédito de R$ 200,00 para Loja X.", "loss", 20000, null, "Cartão de crédito");
        ok("Pix enviado", "Você enviou um Pix de R$ 120,00 para Maria Souza.", "loss", 12000, "Maria Souza", "Pix");
        ok("Pagamento realizado", "Pagamento de boleto de R$ 289,90 realizado.", "loss", 28990, null, "Transferência");
        ok("Pix recebido", "Você recebeu um Pix de R$ 80,00 de João da Silva.", "gain", 8000, "João da Silva", "Pix");
        ok("João Pereira te enviou um Pix", "R$ 35,50", "gain", 3550, "João Pereira", "Pix");
        ok("Compra aprovada", "Limite disponível R$ 5.000,00. Compra de R$ 20,00 em PADARIA SOL.", "loss", 2000, "PADARIA SOL", null);
        ok("Saque realizado", "Saque de R$ 200,00 no caixa eletrônico.", "loss", 20000, null, null);
        // Pix recebido, em vários formatos
        ok("Pix recebido", "Pix recebido de MARIA SOUZA no valor de R$ 100,00.", "gain", 10000, "MARIA SOUZA", "Pix");
        ok("Recebemos seu Pix", "R$ 250,00 de Carlos Lima", "gain", 25000, "Carlos Lima", "Pix");
        ok("Pix recebido com sucesso", "R$ 15,00", "gain", 1500, null, "Pix");
        ok("Você recebeu R$ 50,00", "Ana Paula enviou um Pix para você.", "gain", 5000, "Ana Paula", "Pix");
        ok("Crédito Pix", "Pix creditado: R$ 1.200,00 de EMPRESA LTDA", "gain", 120000, null, "Pix");
        ok("Pix enviado", "Maria Souza recebeu seu Pix de R$ 20,00.", "loss", 2000, null, "Pix");
        none("Sua fatura fechou", "Fatura de R$ 1.500,00 vence dia 10.");
        none("Oferta para você", "Empréstimo pré-aprovado de até R$ 10.000,00.");
        none("Seu código", "Código 123456. Compra de R$ 50,00 aguardando confirmação.");
        none("Rendimento", "Seu dinheiro rendeu R$ 0,42 hoje.");
        none("Novidade", "Conheça o novo cartão.");
        none("Limite", "Seu limite aumentou para R$ 3.000,00");
        System.out.println(fails == 0 ? "\nTODOS OS TESTES PASSARAM" : "\n" + fails + " FALHA(S)");
        // Contas a pagar e possíveis ganhos: só sugestão
        poss("Enel", "Sua conta de luz de R$ 187,45 vence em 10/12.", "loss", 18745, "luz");
        poss("Sabesp", "Conta de água disponível: R$ 92,30. Vencimento 15/12.", "loss", 9230, "água");
        poss("Vivo", "Sua fatura do celular chegou: R$ 119,90, vence dia 08/12.", "loss", 11990, "telefone");
        poss("Claro", "Conta de internet de R$ 99,90 vence amanhã.", "loss", 9990, "amanhã");
        poss("Banco", "Boleto disponível para pagar: R$ 450,00. Vence hoje.", "loss", 45000, "Boleto");
        poss("Itaú", "Débito automático agendado de R$ 210,00 para a conta de energia.", "loss", 21000, "luz");
        poss("Condomínio", "Boleto do condomínio R$ 680,00 vence em 05/12", "loss", 68000, "Condom");
        poss("Banco", "Estorno de R$ 59,90 creditado na sua conta.", "gain", 5990, "Estorno");
        poss("INSS", "Seu benefício de R$ 1.412,00 foi creditado.", "gain", 141200, "Benef");
        poss("Itaú", "Você recebeu um boleto no DDA de ENEL DISTRIBUICAO SP no valor de R$ 210,35, vencimento 12/12.", "loss", 21035, "Enel");
        poss("Bradesco", "Novo boleto DDA: CLARO S.A., R$ 189,90, vence em 15/12.", "loss", 18990, "Claro");
        poss("Santander", "Boleto DDA disponível. Beneficiário: SABESP. Valor R$ 95,10.", "loss", 9510, "Sabesp");
        poss("Banco Inter", "Boleto disponível para pagamento: CONDOMINIO RESIDENCIAL SOL - R$ 640,00", "loss", 64000, "Condominio residencial");
        poss("Caixa", "Há um novo boleto para você pagar. R$ 1.250,00 - ESCOLA MODELO", "loss", 125000, "Escola modelo");
        poss("C6 Bank", "Novo boleto de VIVO S.A. no valor de R$ 134,90 chegou.", "loss", 13490, "Vivo");
        poss("Banco do Brasil", "Boleto a vencer amanhã: CEMIG DISTRIBUICAO. Valor R$ 301,22", "loss", 30122, "Cemig");
        poss("PicPay", "Você tem um boleto para pagar: R$ 59,90 - NETFLIX", "loss", 5990, "Netflix");
        poss("Sicredi", "Boleto DDA cadastrado: COPASA R$ 120,00 vencimento 10/12", "loss", 12000, "Copasa");
        notPoss("Fatura do cartão", "Sua fatura do cartão fechou em R$ 1.500,00, vence dia 10.");
        notPoss("Oferta", "Conta digital com oferta de R$ 100,00 de desconto!");
        notPoss("Código", "Código de verificação 123456. Conta de R$ 50,00.");
        notPoss("Novidade", "Ative a conta e ganhe R$ 20,00.");
        if (fails > 0) System.exit(1);
    }
}
