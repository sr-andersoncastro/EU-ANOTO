package br.local.euanoto.gastos;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.security.MessageDigest;

/**
 * Lê as notificações dos apps de banco escolhidos e guarda os gastos/ganhos reconhecidos.
 * Notificações de qualquer outro app são descartadas sem serem lidas nem guardadas.
 * O app não tem permissão de internet: nada sai do aparelho.
 */
public class NotifService extends NotificationListenerService {

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            String pkg = sbn.getPackageName();
            String app = Apps.nameOf(pkg);
            boolean known = app != null;
            if (known && !Store.appEnabled(this, pkg)) return;
            // Apps fora da lista só são olhados se a pessoa ligou "procurar contas em qualquer app".
            if (!known && (!Store.anyBills(this) || pkg.equals(getPackageName()))) return;
            Notification n = sbn.getNotification();
            if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle x = n.extras;
            if (x == null) return;
            String title = str(x.getCharSequence(Notification.EXTRA_TITLE));
            String text = str(x.getCharSequence(Notification.EXTRA_BIG_TEXT));
            if (text.isEmpty()) text = str(x.getCharSequence(Notification.EXTRA_TEXT));
            Detected d = known ? NotifParser.parseAny(title, text, sbn.getPostTime()) : NotifParser.parsePossible(title, text, sbn.getPostTime());
            if (d == null) return;
            if (!known) {
                if (!"loss".equals(d.type)) return;   // fora da lista, só contas a pagar
                try {
                    app = getPackageManager().getApplicationLabel(getPackageManager().getApplicationInfo(pkg, 0)).toString();
                } catch (Throwable e) {
                    app = pkg;
                }
            }
            d.pkg = pkg;
            d.app = app;
            d.id = sha1(pkg + "|" + title + "|" + text + "|" + (sbn.getPostTime() / 60000L));
            if (Store.add(this, d)) MainActivity.ping();
        } catch (Throwable ignored) {
            // Uma notificação estranha nunca pode derrubar o serviço.
        }
    }

    @Override
    public void onListenerDisconnected() {
        // O Android às vezes solta o serviço (economia de bateria): pede para ligar de novo na hora.
        try {
            if (android.os.Build.VERSION.SDK_INT >= 24)
                requestRebind(new android.content.ComponentName(this, NotifService.class));
        } catch (Throwable ignored) {
        }
    }

    private static String str(CharSequence c) {
        return c == null ? "" : c.toString();
    }

    static String sha1(String s) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-1");
        byte[] h = md.digest(s.getBytes("UTF-8"));
        StringBuilder b = new StringBuilder();
        for (byte v : h) b.append(String.format("%02x", v));
        return b.toString();
    }
}
