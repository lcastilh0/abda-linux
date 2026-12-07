#!/bin/bash

export HISTCONTROL=ignorespace:ignoredups
export PS1='\[\033[1;36m\]abda\[\033[0m\]@\[\033[1;34m\]abda-linux\[\033[0m\]:\[\033[1;37m\]\w\[\033[0m\]\$ '
export PROMPT_COMMAND='/usr/local/bin/abda-sync tree /root 2>/dev/null; /usr/local/bin/abda-sync stats 2>/dev/null'

if [ -z "$ABDA_WELCOMED" ]; then
    export ABDA_WELCOMED=1
    clear
    /usr/local/bin/abdafetch
    echo "Welcome to Abda Linux 1.0! Type 'abda help' to see available commands."
    echo ""
fi
