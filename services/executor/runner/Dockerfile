# ZENTRIX sandbox runner image.
#
# Built from a pinned Python base; dependencies are pinned too so a rebuilt
# image is reproducible. The image is read-only at runtime: the executor mounts
# only tmpfs workspace/tmp and drops every capability.
FROM python:3.12-slim@sha256:5b5fe805d367f8f5a359ded6ab2652b7f9a206453ee6ee789c0045ba6ec15016

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONNOUSERSITE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN pip install --no-cache-dir pytest==8.3.4

COPY zentrix_runner.py /usr/local/bin/zentrix-runner
COPY zentrix_hidden_pytest.py /usr/local/bin/zentrix_hidden_pytest.py
RUN chmod 0555 /usr/local/bin/zentrix-runner

USER 65532:65532
WORKDIR /workspace

ENTRYPOINT ["/usr/local/bin/zentrix-runner"]
