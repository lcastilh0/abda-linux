FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive
ENV TERM=xterm-256color
ENV HOME=/root

# Core utilities + sudo + git + python3.12 + docker
RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    coreutils \
    nano \
    procps \
    sudo \
    ca-certificates \
    git \
    python3.12 \
    python3.12-venv \
    nodejs \
    npm \
    docker.io \
    && ln -sf /usr/bin/python3.12 /usr/local/bin/python \
    && ln -sf /usr/bin/python3.12 /usr/local/bin/python3 \
    && rm -rf /var/lib/apt/lists/*

# Abda Linux OS identity
RUN cat <<'EOF' > /etc/os-release
PRETTY_NAME="Abda Linux 1.0 (Genesis)"
NAME="Abda Linux"
VERSION_ID="1.0"
VERSION="1.0 (Genesis)"
VERSION_CODENAME=genesis
UBUNTU_CODENAME=noble
ID=abda
ID_LIKE="ubuntu debian"
HOME_URL="https://abda.local/"
EOF

RUN echo "abda-linux" > /etc/hostname

# Create real standard Linux user directories in /root
RUN mkdir -p /root/Desktop /root/Documents /root/Downloads /root/Images /root/Music /root/Videos /root/Projects \
    && printf 'Welcome to Abda Linux 1.0!\n' > /root/Documents/welcome.txt

# Copy Abda Linux scripts and profile
COPY rootfs/usr/local/bin/abda /usr/local/bin/abda
COPY rootfs/usr/local/bin/abdafetch /usr/local/bin/abdafetch
COPY rootfs/usr/local/bin/abda-help /usr/local/bin/abda-help
COPY rootfs/usr/local/bin/abda-sync /usr/local/bin/abda-sync
COPY rootfs/etc/profile.d/abda.sh /etc/profile.d/abda.sh

RUN chmod +x /usr/local/bin/abda /usr/local/bin/abdafetch /usr/local/bin/abda-help /usr/local/bin/abda-sync /etc/profile.d/abda.sh \
    && echo 'source /etc/profile.d/abda.sh' >> /root/.bashrc

WORKDIR /root

CMD ["/bin/bash", "-i"]
