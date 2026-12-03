# Puente entre la app (Kotlin) y Node (libnode.so de nodejs-mobile).
cmake_minimum_required(VERSION 3.22.1)
project(raster_native)

add_library(native-lib SHARED native-lib.cpp)

include_directories(${NODEJS_MOBILE_DIR}/include/node)

add_library(libnode SHARED IMPORTED)
set_target_properties(libnode PROPERTIES IMPORTED_LOCATION ${NODEJS_MOBILE_DIR}/bin/${ANDROID_ABI}/libnode.so)

find_library(log-lib log)
target_link_libraries(native-lib libnode ${log-lib})
