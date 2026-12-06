#!/bin/bash
# Monta o APK do Eu Anoto Gastos. Uso: ./build.sh /pasta/das/ferramentas
# A pasta precisa ter: apktool.jar, apksig.jar, dx.jar e android.jar (veja README.md).
set -e
set -o pipefail
JAVAX="--add-exports java.base/sun.security.x509=ALL-UNNAMED --add-exports java.base/sun.security.pkcs=ALL-UNNAMED --add-exports java.base/sun.security.util=ALL-UNNAMED"
RAIZ=$(cd "$(dirname "$0")" && pwd)
FERR=${1:?"informe a pasta das ferramentas"}
T=$RAIZ/_trabalho
rm -rf "$T"; mkdir -p "$T/cls" "$T/dex" "$T/sign" "$RAIZ/saida"

echo "1/6 testando o interpretador de notificacoes"
mkdir -p "$T/test"
javac -encoding UTF-8 -nowarn -source 8 -target 8 -cp "$FERR/android.jar" -d "$T/test" \
  "$RAIZ/src/br/local/euanoto/gastos/Detected.java" "$RAIZ/src/br/local/euanoto/gastos/NotifParser.java" "$RAIZ/test/ParserTest.java" 2>&1 | grep -v -E "warning|^Note|Picked" || true
java -Dfile.encoding=UTF-8 -cp "$T/test" ParserTest 2>&1 | grep -v "Picked up" | tail -3

echo "2/6 compilando o Java"
javac -encoding UTF-8 -nowarn -source 8 -target 8 -cp "$FERR/android.jar" -d "$T/cls" "$RAIZ"/src/br/local/euanoto/gastos/*.java 2>&1 | grep -v -E "warning|^Note|Picked" || true
java -cp "$FERR/dx.jar" com.android.dx.command.Main --dex --min-sdk-version=26 --output="$T/dex/classes.dex" "$T/cls" 2>&1 | grep -v "Picked up" || true
[ -f "$T/dex/classes.dex" ] || { echo "falhou: sem classes.dex"; exit 1; }

echo "3/6 montando recursos e manifesto"
java -jar "$FERR/apktool.jar" b -o "$T/sem-assinar.apk" "$RAIZ/proj" 2>&1 | grep -E "Built|rror|W:" || true
[ -f "$T/sem-assinar.apk" ] || { echo "falhou: apktool"; exit 1; }

echo "4/6 alinhando e juntando o codigo"
python3 "$RAIZ/assinatura/align.py" "$T/sem-assinar.apk" "$T/alinhado.apk" "$T/dex/classes.dex"

echo "5/6 assinando"
cp "$RAIZ/assinatura/Sign.java" "$T/sign/"
( cd "$T/sign" && javac -nowarn -cp "$FERR/apksig.jar" Sign.java 2>&1 | grep -v -E "Note|Picked" || true
  java $JAVAX -cp "$FERR/apksig.jar:." Sign assinar "$RAIZ/assinatura/key.p12" "$T/alinhado.apk" "$RAIZ/saida/EuAnotoGastos.apk" 2>&1 | grep -v Picked
  echo "6/6 verificando"
  java $JAVAX -cp "$FERR/apksig.jar:." Sign verificar "$RAIZ/saida/EuAnotoGastos.apk" 2>&1 | grep -v Picked )
echo "Pronto: $RAIZ/saida/EuAnotoGastos.apk"
