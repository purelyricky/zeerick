# mistake: counts too slowly
import os, shutil
shutil.copytree(os.path.expandvars("$SISDK/platform_sample_app/app/common/example/iostream_usart_baremetal"), "/app/myproject", dirs_exist_ok=True)
# delay 60000
