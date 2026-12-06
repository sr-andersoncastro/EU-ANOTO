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

    public static void main(String[] a) {
        ok("Compra aprovada", "Compra de R$ 45,90 aprovada em MERCADO EXTRA no cartão de crédito.", "loss", 4590, "MERCADO EXTRA", "Cartão de crédito");
        ok("Compra no débito aprovada", "R$ 1.234,56 em POSTO IPIRANGA", "loss", 123456, "POSTO IPIRANGA", "Cartão de débito");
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
        if (fails > 0) System.exit(1);
    }
}
