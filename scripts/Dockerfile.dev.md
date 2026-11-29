### Build the Image

Build the container image using terminal:
```sh
docker build -t chafgram-dev -f Dockerfile.dev .
```

### Run the Container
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

