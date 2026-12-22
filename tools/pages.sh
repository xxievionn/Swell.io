#!/bin/sh
# builds the test pages: /tmp/test3d.html (hooks) and /tmp/lab.html (hooks + lab)
cd /home/claude/swell-ts && node tools/testbuild.mjs tests/hooks.js /tmp/test3d.html && cat tests/hooks.js tests/lab.js > /tmp/hooks_lab.js && node tools/testbuild.mjs /tmp/hooks_lab.js /tmp/lab.html
sed -i 's/^\(\s*\)uiDt = dt;/\1uiDt = dt;if(window.__BOT\&\&__BOT.on\&\&__BOT.tick)__BOT.tick(dt);/' /tmp/test3d.html /tmp/lab.html
