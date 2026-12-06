package br.local.euanoto.gastos;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

/** Funções do Android que a tela (HTML/JS) pode chamar. */
public final class Bridge {
    private Bridge() {}

    /** Leitura de notificações: fila, apps monitorados e atalho para liberar o acesso. */
    public static final class Notif {
        private final MainActivity a;

        public Notif(MainActivity a) {
            this.a = a;
        }

        @JavascriptInterface
        public String pending() {
            return Store.pendingJson(a);
        }

        @JavascriptInterface
        public void remove(String idsJson) {
            try {
                Store.remove(a, new JSONArray(idsJson));
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public int rescan() {
            NotifService s = NotifService.instance;
            return s == null ? -1 : s.scan();
        }

        @JavascriptInterface
        public boolean saveData(String text) {
            return Store.writeData(a, text);
        }

        @JavascriptInterface
        public String loadData() {
            return Store.readData(a);
        }

        @JavascriptInterface
        public boolean listenerEnabled() {
            String s = Settings.Secure.getString(a.getContentResolver(), "enabled_notification_listeners");
            return s != null && s.contains(a.getPackageName());
        }

        @JavascriptInterface
        public void openAccessSettings() {
            a.runOnUiThread(new Runnable() {
                public void run() {
                    try {
                        a.startActivity(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"));
                    } catch (Exception e) {
                        a.startActivity(new Intent(Settings.ACTION_SETTINGS));
                    }
                }
            });
        }

        /** Abre "Informações do app", onde fica "Permitir configurações restritas" (Android 13+). */
        @JavascriptInterface
        public void openAppInfo() {
            a.runOnUiThread(new Runnable() {
                public void run() {
                    Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    i.setData(android.net.Uri.parse("package:" + a.getPackageName()));
                    a.startActivity(i);
                }
            });
        }

        /** Acompanha o tema da tela: cor da barra de status e da barra de navegação. */
        @JavascriptInterface
        public void setTheme(final boolean dark) {
            a.runOnUiThread(new Runnable() {
                public void run() {
                    a.applyTheme(dark, true);
                }
            });
        }

        @JavascriptInterface
        public int sdk() {
            return android.os.Build.VERSION.SDK_INT;
        }

        @JavascriptInterface
        public String apps() {
            JSONArray out = new JSONArray();
            PackageManager pm = a.getPackageManager();
            try {
                for (String[] k : Apps.KNOWN) {
                    boolean installed = true;
                    try {
                        pm.getPackageInfo(k[0], 0);
                    } catch (PackageManager.NameNotFoundException e) {
                        installed = false;
                    }
                    out.put(new JSONObject().put("pkg", k[0]).put("name", k[1]).put("installed", installed)
                            .put("enabled", Store.appEnabled(a, k[0])));
                }
            } catch (Exception ignored) {
            }
            return out.toString();
        }

        /** true se o Android deixa o app mostrar avisos. */
        @JavascriptInterface
        public boolean remindersAllowed() {
            try {
                android.app.NotificationManager nm = (android.app.NotificationManager) a.getSystemService(android.content.Context.NOTIFICATION_SERVICE);
                return nm != null && nm.areNotificationsEnabled();
            } catch (Throwable t) {
                return false;
            }
        }

        /** Android 13+: pede a permissão de avisos. Antes disso, abre as configurações do app. */
        @JavascriptInterface
        public void requestReminders() {
            a.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (android.os.Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                            a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 21);
                        } else {
                            Intent i = new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                            i.putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, a.getPackageName());
                            a.startActivity(i);
                        }
                    } catch (Throwable ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean anyBills() {
            return Store.anyBills(a);
        }

        @JavascriptInterface
        public void setAnyBills(boolean on) {
            Store.setAnyBills(a, on);
        }

        @JavascriptInterface
        public void setApp(String pkg, boolean on) {
            Store.setApp(a, pkg, on);
        }
    }

    /** Salvar cópia de segurança (a tela já chama AndroidBackup.save). */
    public static final class Backup {
        private final MainActivity a;

        public Backup(MainActivity a) {
            this.a = a;
        }

        @JavascriptInterface
        public void save(String text) {
            try {
                a.saveFile("eu-anoto-gastos-backup.json", "application/json", text.getBytes("UTF-8"), null);
            } catch (Exception ignored) {
            }
        }
    }

    /** PDF, Excel e avisos: mesmo contrato do app Eu Anoto (AndroidPlus.call). */
    public static final class Plus {
        private final MainActivity a;

        public Plus(MainActivity a) {
            this.a = a;
        }

        @JavascriptInterface
        public void call(String method, String request, String json) {
            try {
                JSONArray args = new JSONArray(json == null || json.isEmpty() ? "[]" : json);
                if ("pdf".equals(method)) {
                    a.printHtml(args.getString(0), request);
                } else if ("xlsx".equals(method)) {
                    byte[] bytes = Base64.decode(args.getString(0), Base64.DEFAULT);
                    String name = args.optString(1, "Eu-Anoto.xlsx");
                    a.saveFile(name, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", bytes, request);
                } else if ("securityState".equals(method)) {
                    a.reply(request, new JSONObject().put("ok", true).put("enabled", false).put("backupEncrypted", false));
                } else if ("notifications".equals(method)) {
                    a.reply(request, new JSONObject().put("ok", true).put("message",
                            "Os avisos de contas recorrentes aparecem dentro do aplicativo, na tela Início."));
                } else if ("schedule".equals(method)) {
                    Lembretes.schedule(a, args.optJSONArray(0) == null ? new JSONArray() : args.optJSONArray(0), args.optInt(1, 9));
                    a.reply(request, new JSONObject().put("ok", true));
                } else {
                    a.reply(request, new JSONObject().put("ok", false).put("message", "Função não disponível neste aplicativo."));
                }
            } catch (Exception e) {
                try {
                    a.reply(request, new JSONObject().put("ok", false).put("message", "Não foi possível concluir a operação."));
                } catch (Exception ignored) {
                }
            }
        }
    }
}
