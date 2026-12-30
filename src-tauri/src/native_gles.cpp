#include <windows.h>
#include "js/quickjs.h"
#include <GLES3/gl3.h>
#include <EGL/egl.h>

// The same private ES3 context owns every pass, including presentation.
// No driver handles or JavaScript source are accepted from the WebView.
#include <algorithm>
#include <string>
#include <vector>
#include <stdexcept>
#include <memory>
#include <cmath>
#include <cstring>

namespace {
struct Surface;
thread_local HMODULE dll;
template<typename T> T proc(const char* sym) {
    auto p = reinterpret_cast<T>(GetProcAddress(dll,sym));
    if (!p) throw std::runtime_error(sym);
    return p;
}
#define GL(x) proc<decltype(&gl##x)>("gl" #x)
#define EGL(x) proc<decltype(&egl##x)>("EGL_" #x)

struct Text {
    JSContext* ctx;
    const char* str;
    Text(JSContext* c, JSValue v):ctx(c),str(JS_ToCString(c,v)){}
    ~Text(){JS_FreeCString(ctx,str);}
};
struct Bytes {
    size_t n=0;
    unsigned char* p;
    Bytes(JSContext* c,JSValue v) {
        size_t offset=0,len=0,stride=0;
        JSValue b=JS_GetTypedArrayBuffer(c,v,&offset,&len,&stride);
        p=JS_GetArrayBuffer(c,&n,b);
        JS_FreeValue(c,b);
        if (!p || offset>n || len>n-offset) throw std::runtime_error("Invalid GPU span");
        p+=offset; n=len;
    }
    template<class T> const T* as(size_t min=1){
        if (min>n/sizeof(T) || reinterpret_cast<uintptr_t>(p)%alignof(T))
            throw std::runtime_error("Short GPU span");
        return reinterpret_cast<T*>(p);
    }
};

enum Op {
#define GEN(x) Create##x,Delete##x,
#define RUN(x,...) x,
#define ONE(x) x,
#define TWO(x) x,
#define THREE(x) x,
#define FOUR(x) x,
#include "operations.h"
#undef GEN
#undef RUN
#undef ONE
#undef TWO
#undef THREE
#undef FOUR
#define SPECIAL(x) x,
#include "special.h"
#undef SPECIAL
    OpCount
};
static JSValue call(JSContext* c,JSValue,int argc,JSValue* v,int op) {
  try {
    auto i=[&](int k){int32_t t=0;if(k<argc)JS_ToInt32(c,&t,v[k]);return t;};
    auto f=[&](int k){double t=0;if(k<argc)JS_ToFloat64(c,&t,v[k]);return float(t);};
    auto ptr=[&](int k){return reinterpret_cast<void*>(uintptr_t(uint32_t(i(k))));};
    GLuint obj=0;
    GLint result=0;
    switch(op){
#define GEN(x) case Create##x: GL(Gen##x##s)(1,&obj); return JS_NewUint32(c,obj); \
    case Delete##x: obj=i(0); GL(Delete##x##s)(1,&obj);break;
#define RUN(x,...) case x: GL(x)(__VA_ARGS__);break;
#define ONE(x) RUN(x,i(0))
#define TWO(x) RUN(x,i(0),i(1))
#define THREE(x) RUN(x,i(0),i(1),i(2))
#define FOUR(x) RUN(x,i(0),i(1),i(2),i(3))
#include "operations.h"
      case CreateProgram:return JS_NewUint32(c,GL(CreateProgram)());
      case CreateShader:return JS_NewUint32(c,GL(CreateShader)(i(0)));
      case CheckFramebufferStatus:return JS_NewUint32(c,GL(CheckFramebufferStatus)(i(0)));
      case GetError:return JS_NewUint32(c,GL(GetError)());
      case GetUniformLocation:{
        Text name(c,v[1]);return JS_NewInt32(c,GL(GetUniformLocation)(i(0),name.str));}
      case ShaderSource:{
        Text src(c,v[1]);GL(ShaderSource)(i(0),1,&src.str,nullptr);break;}
      case GetProgramParameter:GL(GetProgramiv)(i(0),i(1),&result);return JS_NewInt32(c,result);
      case GetShaderParameter:GL(GetShaderiv)(i(0),i(1),&result);return JS_NewInt32(c,result);
      case GetProgramInfoLog:case GetShaderInfoLog:{
        char buf[4096]={};
        (op==GetProgramInfoLog?GL(GetProgramInfoLog):GL(GetShaderInfoLog))(i(0),sizeof(buf),nullptr,buf);
        return JS_NewString(c,buf);}
      case BufferData:{
        if(JS_IsNumber(v[1]))GL(BufferData)(i(0),i(1),nullptr,i(2));
        else { Bytes b(c,v[1]); GL(BufferData)(i(0),b.n,b.p,i(2)); }
        break;}
      case BufferSubData:{
        Bytes b(c,v[2]);GL(BufferSubData)(i(0),i(1),b.n,b.p);break;}
      case Uniform2fv:case Uniform3fv:case Uniform4fv:case UniformMatrix4fv:{
        bool mat=op==UniformMatrix4fv;
        Bytes b(c,v[mat?2:1]);
        int n=static_cast<int>(b.n/4);
        auto a=b.as<float>();
        if(mat)GL(UniformMatrix4fv)(i(0),n/16,GL_FALSE,a);
        else if(op==Uniform2fv) GL(Uniform2fv)(i(0),n/2,a);
        else if(op==Uniform3fv) GL(Uniform3fv)(i(0),n/3,a);
        else GL(Uniform4fv)(i(0),n/4,a);
        break;}
      case ClearBufferfv:{
        Bytes b(c,v[2]);GL(ClearBufferfv)(i(0),i(1),b.as<float>(4));break;}
      case DrawBuffers:case InvalidateFramebuffer:{
        Bytes b(c,v[op==DrawBuffers?0:1]);
        if(op==DrawBuffers)GL(DrawBuffers)(GLsizei(b.n/4),b.as<GLuint>());
        else GL(InvalidateFramebuffer)(i(0),GLsizei(b.n/4),b.as<GLuint>());
        break;}
      case TexImage2D:case TexSubImage2D:case TexSubImage3D:{
        // Only RGBA8 transfers and the baked RG8/R8 light maps enter here.
        bool array=op==TexSubImage3D, sub=op==TexSubImage2D;
        int w=i(array?5:sub?4:3), h=i(array?6:sub?5:4), format=i(array?8:6);
        int channels=format==GL_RED?1:format==GL_RG?2:format==GL_RGBA?4:0;
        if(w<1||h<1||w>16384||h>16384||!channels||i(array?9:7)!=GL_UNSIGNED_BYTE||(array&&i(7)!=1))
            throw std::runtime_error("Unsupported texture upload");
        Bytes b(c,v[array?10:8]);
        auto p=b.as<unsigned char>(size_t(w)*h*channels);
        GL(PixelStorei)(GL_UNPACK_ALIGNMENT,1);
        if(array)GL(TexSubImage3D)(i(0),i(1),i(2),i(3),i(4),w,h,1,format,GL_UNSIGNED_BYTE,p);
        else if(sub)GL(TexSubImage2D)(i(0),i(1),i(2),i(3),w,h,format,GL_UNSIGNED_BYTE,p);
        else GL(TexImage2D)(i(0),i(1),i(2),w,h,0,format,GL_UNSIGNED_BYTE,p);
        break;}
      default: throw std::runtime_error("Unknown renderer operation");
    }
    return JS_UNDEFINED;
  } catch(const std::exception& e){return JS_ThrowInternalError(c,"%s",e.what());}
}


#undef GEN
#undef RUN
#undef ONE
#undef TWO
#undef THREE
#undef FOUR
const char* names[]={
#define GEN(x) "Create"#x,"Delete"#x,
#define RUN(x,...) #x,
#define ONE(x) #x,
#define TWO(x) #x,
#define THREE(x) #x,
#define FOUR(x) #x,
#define SPECIAL(x) #x,
#include "operations.h"
#include "special.h"
};
static_assert(sizeof(names)/sizeof(*names)==OpCount);

struct Surface {
    EGLDisplay display=nullptr;
    EGLSurface surface=nullptr;
    EGLContext context=nullptr;
    JSRuntime* rt=nullptr;
    JSContext* js=nullptr;
    int width=0,height=0;
    void open(const wchar_t* path,HWND hwnd,int w,int h) {
        dll=LoadLibraryExW(path,nullptr,LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32);
        if(!dll)throw std::runtime_error("ANGLE unavailable");
        display=EGL(GetDisplay)(EGL_DEFAULT_DISPLAY);
        if(!display || !EGL(Initialize)(display,nullptr,nullptr))throw std::runtime_error("EGL display");
        const EGLint attrs[]={EGL_SURFACE_TYPE,hwnd?EGL_WINDOW_BIT:EGL_PBUFFER_BIT,EGL_RENDERABLE_TYPE,EGL_OPENGL_ES3_BIT,
            EGL_RED_SIZE,8,EGL_GREEN_SIZE,8,EGL_BLUE_SIZE,8,EGL_ALPHA_SIZE,8,EGL_DEPTH_SIZE,0,EGL_STENCIL_SIZE,0,EGL_SAMPLES,0,EGL_NONE};
        EGLint num=0; EGLConfig config=nullptr;
        if(!EGL(ChooseConfig)(display,attrs,&config,1,&num)||!num)throw std::runtime_error("EGL config");
        const EGLint ctx[]={EGL_CONTEXT_CLIENT_VERSION,3,EGL_NONE};
        context=EGL(CreateContext)(display,config,EGL_NO_CONTEXT,ctx);
        if(!context)throw std::runtime_error("EGL context");
        // ANGLE scales the fixed drawing buffer to the child HWND at presentation.
        const EGLint size[]={EGL_WIDTH,w,EGL_HEIGHT,h,hwnd?0x3201:EGL_NONE,EGL_TRUE,EGL_NONE};
        surface=hwnd?EGL(CreateWindowSurface)(display,config,hwnd,size):EGL(CreatePbufferSurface)(display,config,size);
        if(!surface||!EGL(MakeCurrent)(display,surface,surface,context))throw std::runtime_error("EGL surface");
        EGL(QuerySurface)(display,surface,EGL_WIDTH,&width);
        EGL(QuerySurface)(display,surface,EGL_HEIGHT,&height);
        if(width!=w||height!=h)throw std::runtime_error("EGL resolution mismatch");
        auto renderer=reinterpret_cast<const char*>(GL(GetString)(GL_RENDERER));
        if(!renderer||!strstr(renderer,"Direct3D11")||strstr(renderer,"Microsoft Basic")||strstr(renderer,"WARP"))
            throw std::runtime_error("Hardware D3D11 required");
        rt=JS_NewRuntime();
        if(!rt)throw std::runtime_error("No native runtime");
        JS_SetMemoryLimit(rt,384u<<20);
        JS_SetMaxStackSize(rt,3u<<20);
        js=JS_NewContext(rt);
        if(!js)throw std::runtime_error("No native context");
        auto global=JS_GetGlobalObject(js);
        auto api=JS_NewObject(js);
        for(int k=0;k<OpCount;++k){
            std::string name=names[k];name[0]=char(tolower(name[0]));
            JS_SetPropertyStr(js,api,name.c_str(),JS_NewCFunctionMagic(js,call,names[k],11,JS_CFUNC_generic_magic,k));
        }
        JS_SetPropertyStr(js,global,"gpu",api);
        JS_FreeValue(js,global);
    }
    ~Surface(){
        if(js)JS_FreeContext(js);
        if(rt)JS_FreeRuntime(rt);
        if(display)try{
            EGL(MakeCurrent)(display,EGL_NO_SURFACE,EGL_NO_SURFACE,EGL_NO_CONTEXT);
            if(surface)EGL(DestroySurface)(display,surface);
            if(context)EGL(DestroyContext)(display,context);
            EGL(Terminate)(display);
            EGL(ReleaseThread)();
        }catch(...){}
        if(dll){FreeLibrary(dll);dll=nullptr;}
    }
    void check(JSValue v){
        if(!JS_IsException(v)){JS_FreeValue(js,v);return;}
        auto ex=JS_GetException(js);
        auto stack=JS_GetPropertyStr(js,ex,"stack");
        std::string msg;
        {Text a(js,ex),b(js,stack);msg=std::string(a.str?a.str:"JS error")+"\n"+(b.str?b.str:"");}
        JS_FreeValue(js,stack);JS_FreeValue(js,ex);
        throw std::runtime_error(msg);
    }
    void run(const char* name,JSValue arg){
        auto global=JS_GetGlobalObject(js);
        auto fn=JS_GetPropertyStr(js,global,name);
        auto v=JS_Call(js,fn,global,1,&arg);
        JS_FreeValue(js,arg);JS_FreeValue(js,fn);JS_FreeValue(js,global);
        check(v);
        JSContext *pending=nullptr;
        while(JS_IsJobPending(rt))if(JS_ExecutePendingJob(rt,&pending)<0)check(JS_EXCEPTION);
    }
};
}
extern "C" void* wn_open(const wchar_t* dllPath,HWND hwnd,int w,int h,const char* src,char* err) {
    try {
        auto s=std::make_unique<Surface>();
        s->open(dllPath,hwnd,w,h);
        s->check(JS_Eval(s->js,src,strlen(src),"renderer.js",JS_EVAL_TYPE_GLOBAL));
        return s.release();
    }catch(const std::exception& e){snprintf(err,2048,"%s",e.what());return nullptr;}
}
extern "C" void wn_close(Surface* s){delete s;}
extern "C" int wn_frame(Surface* s,const char* name,const unsigned char* data,size_t size,double time,unsigned char* pixels,char* err){
    try {
        JSValue arg=data?((strcmp(name,"supply")==0||strcmp(name,"modelBytes")==0)?JS_NewArrayBufferCopy(s->js,data,size):
              JS_ParseJSON(s->js,reinterpret_cast<const char*>(data),size,"transfer")):JS_NewFloat64(s->js,time);
        if(JS_IsException(arg))s->check(arg);
        s->run(name,arg);
        if(!strcmp(name,"frame")){
            if(pixels)GL(ReadPixels)(0,0,s->width,s->height,GL_RGBA,GL_UNSIGNED_BYTE,pixels);
            auto error=GL(GetError)();
            if(error)throw std::runtime_error("GLES error "+std::to_string(error));
            if(!EGL(SwapBuffers)(s->display,s->surface))throw std::runtime_error("Present failed");
        }
        return 1;
    }catch(const std::exception& e){snprintf(err,2048,"%s",e.what());return 0;}
}
// Small control messages stay inside this process. The audio graph owns its
// clock, samples and convolution state independently of the GPU swap chain.
extern "C" int wn_mix(Surface* s,char* dest,size_t size){
    auto js=s->js;
    auto global=JS_GetGlobalObject(js);
    auto sim=JS_GetPropertyStr(js,global,"nativeSimulation");
    auto fn=JS_GetPropertyStr(js,sim,"pollMix");
    auto json=JS_Call(js,fn,sim,0,nullptr);
    JS_FreeValue(js,fn);JS_FreeValue(js,sim);JS_FreeValue(js,global);
    if(JS_IsException(json))return -1;
    size_t length=0;
    auto data=JS_ToCStringLen(js,&length,json);
    bool ok=data && length<size;
    if(ok)memcpy(dest,data,length);
    JS_FreeCString(js,data);
    JS_FreeValue(js,json);
    return ok?int(length):-1;
}
