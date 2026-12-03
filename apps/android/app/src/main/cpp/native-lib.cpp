// Arranca Node dentro de la app. node::Start bloquea mientras el servidor corre: se llama
// desde un hilo propio (NodeRunner.kt). Lo que Node imprime va al registro de Android
// (logcat, etiqueta RASTER-node).

#include <android/log.h>
#include <jni.h>
#include <pthread.h>
#include <unistd.h>

#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>

#include "node.h"

namespace {

const char *kTag = "RASTER-node";
int pipeOut[2];
// Copia de lo que imprime Node en un archivo (ruta en RASTER_NODE_LOG), para mostrarlo si algo falla.
FILE *logFile = nullptr;
int pipeErr[2];
pthread_t threadOut;
pthread_t threadErr;

void *forward(void *arg) {
  const int fd = *static_cast<int *>(arg);
  const int priority = fd == pipeErr[0] ? ANDROID_LOG_ERROR : ANDROID_LOG_INFO;
  char buf[2048];
  ssize_t n;
  while ((n = read(fd, buf, sizeof buf - 1)) > 0) {
    if (buf[n - 1] == '\n') --n;
    buf[n] = 0;
    __android_log_write(priority, kTag, buf);
    if (logFile) {
      fprintf(logFile, "%s\n", buf);
      fflush(logFile);
    }
  }
  return nullptr;
}

void redirectOutput() {
  if (const char *path = getenv("RASTER_NODE_LOG")) logFile = fopen(path, "w");
  setvbuf(stdout, nullptr, _IOLBF, 0);
  setvbuf(stderr, nullptr, _IONBF, 0);
  pipe(pipeOut);
  pipe(pipeErr);
  dup2(pipeOut[1], STDOUT_FILENO);
  dup2(pipeErr[1], STDERR_FILENO);
  pthread_create(&threadOut, nullptr, forward, &pipeOut[0]);
  pthread_create(&threadErr, nullptr, forward, &pipeErr[0]);
  pthread_detach(threadOut);
  pthread_detach(threadErr);
}

}  // namespace

extern "C" JNIEXPORT void JNICALL
Java_com_mamutherd_raster_NodeRunner_setEnv(JNIEnv *env, jobject, jstring name, jstring value) {
  const char *n = env->GetStringUTFChars(name, nullptr);
  const char *v = env->GetStringUTFChars(value, nullptr);
  setenv(n, v, 1);
  env->ReleaseStringUTFChars(name, n);
  env->ReleaseStringUTFChars(value, v);
}

extern "C" JNIEXPORT jint JNICALL
Java_com_mamutherd_raster_NodeRunner_startNode(JNIEnv *env, jobject, jobjectArray arguments) {
  const jsize count = env->GetArrayLength(arguments);
  // Node espera los argumentos en un solo bloque de memoria contiguo.
  std::vector<std::string> args;
  size_t total = 0;
  for (jsize i = 0; i < count; i++) {
    auto js = static_cast<jstring>(env->GetObjectArrayElement(arguments, i));
    const char *c = env->GetStringUTFChars(js, nullptr);
    args.emplace_back(c);
    total += args.back().size() + 1;
    env->ReleaseStringUTFChars(js, c);
  }
  char *block = static_cast<char *>(calloc(total, 1));
  std::vector<char *> argv;
  char *pos = block;
  for (const auto &a : args) {
    memcpy(pos, a.c_str(), a.size());
    argv.push_back(pos);
    pos += a.size() + 1;
  }
  redirectOutput();
  return static_cast<jint>(node::Start(static_cast<int>(argv.size()), argv.data()));
}
