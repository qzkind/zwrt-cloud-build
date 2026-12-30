#!/bin/sh
# wrapper: run x86_64 BTSSVDownServiceNew under qemu-user-static
EMU=/overlay/x86emu
cd $EMU || exit 1
export LD_LIBRARY_PATH=$EMU/sysroot/lib64
exec $EMU/qemu-x86_64-static -L $EMU/sysroot -E LD_LIBRARY_PATH=$EMU/sysroot/lib64 \
     $EMU/BTSSVDownServiceNew start
