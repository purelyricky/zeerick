import os
os.makedirs("/app/mysketch", exist_ok=True)
open("/app/mysketch/mysketch.ino", "w").write('#include <Arduino_RouterBridge.h>\n\nvoid setup() {\n  Monitor.begin();\n}\n\nvoid loop() {\n  static int n;\n  Monitor.print("COUNT ");\n  Monitor.println(++n);\n  delay(2000);\n}\n')
