### Build the Image

From the repository root:
```sh
just build-docker-dev
```

Equivalent raw command (from `scripts/`):
```sh
docker build -t chafgram-dev -f Dockerfile.dev .
```

### Run the Container

From the repository root:
```sh
just start-docker-dev
```

Equivalent raw command:
```sh
docker run -d \
  --name chafgram-dev \
  --privileged \
  -v /sys/fs/cgroup:/sys/fs/cgroup:rw \
  --cgroupns=host \
  chafgram-dev
```

#### Alternative: Using Sysbox for Secure, Unprivileged Containers

If you have sysbox-runc installed on your host, you can run it completely isolated like this:
```sh
docker run -d \
  --name chafgram-dev \
  --runtime=sysbox-runc \
  chafgram-dev
```

4. Verify and Test

```sh
docker exec -it chafgram-dev bash
```

