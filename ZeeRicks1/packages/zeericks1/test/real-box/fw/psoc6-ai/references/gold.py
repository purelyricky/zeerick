import os, shutil
shutil.copytree(os.path.expandvars("/opt/mtb/templates/blinky"), "/app/myproject", dirs_exist_ok=True)
# delay 1000
