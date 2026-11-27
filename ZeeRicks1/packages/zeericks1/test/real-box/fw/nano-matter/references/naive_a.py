# mistake: counts too slowly
import os
os.makedirs("/app/mysketch", exist_ok=True)
open("/app/mysketch/mysketch.ino", "w").write('void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  static int n;\n  Serial.print("COUNT ");\n  Serial.println(++n);\n  delay(60000);\n}\n')
