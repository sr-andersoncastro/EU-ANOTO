package br.local.euanoto.gastos;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import java.util.Locale;

/** Mostra o lembrete no horário agendado, com fala de assistente. */
public class ReminderReceiver extends BroadcastReceiver {
    static final String CHANNEL = "lembretes";

    @Override
    public void onReceive(Context ctx, Intent in) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null || !nm.areNotificationsEnabled()) return;
            String title = in.getStringExtra("title");
            if (title == null || title.isEmpty()) title = "uma conta";
            long amount = in.getLongExtra("amount", 0);
            String date = in.getStringExtra("date");
            int off = in.getIntExtra("off", 0);
            String br = date != null && date.length() == 10 ? date.substring(8, 10) + "/" + date.substring(5, 7) : "";
            String valor = amount > 0 ? String.format(new Locale("pt", "BR"), "R$ %,.2f", amount / 100.0) + " · " : "";
            String head, body;
            if (off == 2) {
                head = "Oi! Daqui a 2 dias vence: " + title;
                body = valor + "vence dia " + br + ". Que tal já separar o dinheiro?";
            } else if (off == 1) {
                head = "Amanhã vence: " + title;
                body = valor + "dia " + br + ". O saldo já está pronto?";
            } else {
                head = "Hoje vence: " + title;
                body = valor + "Já pagou? Abra o app e toque em \"Paguei\" para registrar.";
            }
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel ch = new NotificationChannel(CHANNEL, "Lembretes de pagamento", NotificationManager.IMPORTANCE_HIGH);
                ch.setDescription("Avisos 2 dias antes, 1 dia antes e no dia do vencimento");
                nm.createNotificationChannel(ch);
            }
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(ctx, CHANNEL) : new Notification.Builder(ctx);
            b.setSmallIcon(android.R.drawable.ic_dialog_info)
                    .setContentTitle(head)
                    .setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setContentIntent(pi)
                    .setAutoCancel(true);
            nm.notify((title + date + off).hashCode(), b.build());
        } catch (Throwable ignored) {
        }
    }
}
