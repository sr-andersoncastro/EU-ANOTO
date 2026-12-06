import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.File;
import java.io.FileInputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Collections;

/** Uso: Sign assinar chave.p12 entrada.apk saida.apk | Sign verificar apk */
public class Sign {
    static final String SENHA = "euanotogastos";

    public static void main(String[] a) throws Exception {
        if (a[0].equals("assinar")) {
            KeyStore ks = KeyStore.getInstance("PKCS12");
            try (FileInputStream in = new FileInputStream(a[1])) { ks.load(in, SENHA.toCharArray()); }
            PrivateKey k = (PrivateKey) ks.getKey("key", SENHA.toCharArray());
            X509Certificate c = (X509Certificate) ks.getCertificate("key");
            ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("key", k, Collections.singletonList(c)).build();
            new ApkSigner.Builder(Collections.singletonList(sc)).setInputApk(new File(a[2])).setOutputApk(new File(a[3]))
                    .setMinSdkVersion(26).setV1SigningEnabled(false).setV2SigningEnabled(true).build().sign();
            System.out.println("assinado");
        } else {
            ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).build().verify();
            System.out.println("verificado: " + r.isVerified() + " v1=" + r.isVerifiedUsingV1Scheme() + " v2=" + r.isVerifiedUsingV2Scheme());
            for (Object e : r.getErrors()) System.out.println("ERRO: " + e);
            if (!r.isVerified()) System.exit(1);
        }
    }
}
