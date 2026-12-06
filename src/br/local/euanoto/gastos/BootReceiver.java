package br.local.euanoto.gastos;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Depois de ligar o celular ou atualizar o app, agenda de novo os lembretes. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent in) {
        String a = in == null ? null : in.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            try {
                Lembretes.reschedule(ctx);
            } catch (Throwable ignored) {
            }
        }
    }
}
