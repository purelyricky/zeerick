import os, shutil
shutil.copytree(os.path.expandvars("/opt/st/templates/hello"), "/app/myproject", dirs_exist_ok=True)
# delay 1000
