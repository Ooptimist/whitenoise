// One hardware depth pass per new viewpoint-independent light map.
// No swap chain, WARP fallback, persistent secondary device or per-frame readback.
#define WIN32_LEAN_AND_MEAN
#include <d3d11.h>
#include <d3dcompiler.h>
#include <wrl/client.h>
#include <cstdint>
using Microsoft::WRL::ComPtr;

static const char vs[] = R"(
cbuffer Frame { column_major float4x4 light; uint mask; };
float4 main(int4 p : POSITION, uint2 tile : TEXCOORD0, float tag : TEXCOORD1) : SV_POSITION {
    bool solid = ((mask & 1) && (tag==74||tag==80||tag==81||tag==84||tag==91||tag==92))
      || ((mask & 2) && (tag==78||tag==85||tag==86||tag==89))
      || ((mask & 4) && (tag==80||tag==81||tag==86||tag==96))
      || ((mask & 8) && ((tag>=80 && tag<=82)||tag==86||tag==93||tag==96))
      || ((mask & 16) && ((tag>=80 && tag<=84)||(tag>=86 && tag<=89)))
      || ((mask & 32) && tag>=80 && tag<=86)
      || ((mask & 64) && tag>=81 && tag<=84)
      || ((mask & 128) && tag>=80 && tag<=87)
      || ((mask & 256) && tag>=80 && tag<=92)
      || ((mask & 512) && tag>=78 && tag<=100 && tag!=79);
    bool skip = ((mask & 512) && (tag==78 || tile.y==12 || (tile.y==13 && tile.x==3)))
      || (tag>=58 && tag<64) || tag==67 || tag==71 || (tag>=73 && !solid);
    float4 q = skip ? float4(2,2,2,1) : mul(transpose(light),float4(float3(p.xyz)/1024.0,1.0));
    return float4(q.x,-q.y,(q.z+q.w)*0.5,q.w);
}
)";

#define TRY(expr) do { HRESULT result=(expr); if(FAILED(result)) return result; } while(0)
extern "C" HRESULT scene_depth(const void* vertices, UINT bytes, const void* indices,
                              UINT count, const float* matrix, UINT mask,
                              UINT side, uint32_t* pixels, UINT adapterId) {
    ComPtr<IDXGIAdapter1> adapter;
    if(adapterId) {
        ComPtr<IDXGIFactory1> factory;
        TRY(CreateDXGIFactory1(IID_PPV_ARGS(&factory)));
        for(UINT i=0;;++i) {
            TRY(factory->EnumAdapters1(i,adapter.ReleaseAndGetAddressOf()));
            DXGI_ADAPTER_DESC1 desc={};
            TRY(adapter->GetDesc1(&desc));
            if(desc.DeviceId==adapterId && !(desc.Flags&DXGI_ADAPTER_FLAG_SOFTWARE)) break;
        }
    }
    ComPtr<ID3D11Device> dev;
    ComPtr<ID3D11DeviceContext> ctx;
    const D3D_FEATURE_LEVEL levels[] = {D3D_FEATURE_LEVEL_11_0};
    TRY(D3D11CreateDevice(adapter.Get(),adapter ? D3D_DRIVER_TYPE_UNKNOWN : D3D_DRIVER_TYPE_HARDWARE,nullptr,D3D11_CREATE_DEVICE_SINGLETHREADED,
                          levels,1,D3D11_SDK_VERSION,&dev,nullptr,&ctx));
    ComPtr<ID3DBlob> shader;
    TRY(D3DCompile(vs,sizeof(vs)-1,nullptr,nullptr,nullptr,"main","vs_5_0",D3DCOMPILE_OPTIMIZATION_LEVEL2,0,&shader,nullptr));
    ComPtr<ID3D11VertexShader> program;
    TRY(dev->CreateVertexShader(shader->GetBufferPointer(),shader->GetBufferSize(),nullptr,&program));
    const D3D11_INPUT_ELEMENT_DESC attrs[] = {
        {"POSITION",0,DXGI_FORMAT_R16G16B16A16_SINT,0,0,D3D11_INPUT_PER_VERTEX_DATA,0},
        {"TEXCOORD",0,DXGI_FORMAT_R8G8_UINT,0,20,D3D11_INPUT_PER_VERTEX_DATA,0},
        {"TEXCOORD",1,DXGI_FORMAT_R16_FLOAT,0,22,D3D11_INPUT_PER_VERTEX_DATA,0}
    };
    ComPtr<ID3D11InputLayout> layout;
    TRY(dev->CreateInputLayout(attrs,3,shader->GetBufferPointer(),shader->GetBufferSize(),&layout));
    auto upload = [&](UINT kind, UINT size, const void* src, ID3D11Buffer** dst) {
        D3D11_BUFFER_DESC desc = {};
        desc.ByteWidth=size;
        desc.BindFlags=kind;
        desc.Usage=D3D11_USAGE_IMMUTABLE;
        D3D11_SUBRESOURCE_DATA data = {src,0,0};
        return dev->CreateBuffer(&desc,&data,dst);
    };
    struct { float light[16]; UINT flags[4]; } frame = {};
    // Match ANGLE's transposed matrix storage so the shader uses the same
    // dot product evaluation order as the fallback depth pass.
    for(UINT i=0;i<4;i++) for(UINT j=0;j<4;j++) frame.light[i*4+j]=matrix[j*4+i];
    frame.flags[0]=mask;
    ComPtr<ID3D11Buffer> vb, ib, cb;
    TRY(upload(D3D11_BIND_VERTEX_BUFFER,bytes,vertices,&vb));
    TRY(upload(D3D11_BIND_INDEX_BUFFER,count*4,indices,&ib));
    TRY(upload(D3D11_BIND_CONSTANT_BUFFER,sizeof(frame),&frame,&cb));
    D3D11_TEXTURE2D_DESC tex = {};
    tex.Width=tex.Height=side;
    tex.MipLevels=tex.ArraySize=tex.SampleDesc.Count=1;
    tex.Format=DXGI_FORMAT_R24G8_TYPELESS;
    tex.BindFlags=D3D11_BIND_DEPTH_STENCIL;
    ComPtr<ID3D11Texture2D> depth, staging;
    TRY(dev->CreateTexture2D(&tex,nullptr,&depth));
    D3D11_DEPTH_STENCIL_VIEW_DESC view={};
    view.Format=DXGI_FORMAT_D24_UNORM_S8_UINT;
    view.ViewDimension=D3D11_DSV_DIMENSION_TEXTURE2D;
    ComPtr<ID3D11DepthStencilView> dsv;
    TRY(dev->CreateDepthStencilView(depth.Get(),&view,&dsv));
    tex.Usage=D3D11_USAGE_STAGING;
    tex.BindFlags=0;
    tex.CPUAccessFlags=D3D11_CPU_ACCESS_READ;
    TRY(dev->CreateTexture2D(&tex,nullptr,&staging));
    D3D11_RASTERIZER_DESC raster = {};
    raster.FillMode=D3D11_FILL_SOLID;
    raster.CullMode=D3D11_CULL_NONE;
    raster.DepthClipEnable=TRUE;
    ComPtr<ID3D11RasterizerState> state;
    TRY(dev->CreateRasterizerState(&raster,&state));
    D3D11_VIEWPORT viewport={0,0,float(side),float(side),0,1};
    ctx->RSSetViewports(1,&viewport);
    ctx->RSSetState(state.Get());
    ctx->IASetInputLayout(layout.Get());
    ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
    UINT stride=32,offset=0;
    ctx->IASetVertexBuffers(0,1,vb.GetAddressOf(),&stride,&offset);
    ctx->IASetIndexBuffer(ib.Get(),DXGI_FORMAT_R32_UINT,0);
    ctx->VSSetShader(program.Get(),nullptr,0);
    ctx->VSSetConstantBuffers(0,1,cb.GetAddressOf());
    ctx->OMSetRenderTargets(0,nullptr,dsv.Get());
    ctx->ClearDepthStencilView(dsv.Get(),D3D11_CLEAR_DEPTH,1,0);
    ctx->DrawIndexed(count,0,0);
    ctx->OMSetRenderTargets(0,nullptr,nullptr);
    ctx->CopyResource(staging.Get(),depth.Get());
    D3D11_MAPPED_SUBRESOURCE map = {};
    TRY(ctx->Map(staging.Get(),0,D3D11_MAP_READ,0,&map));
    for(UINT y=0;y<side;y++){
        auto row=reinterpret_cast<const uint32_t*>(static_cast<const uint8_t*>(map.pData)+y*map.RowPitch);
        for(UINT x=0;x<side;x++){
            const UINT d=row[x]&0xffffff;
            pixels[y*side+x]=(d<<8)|(d>>16);
        }
    }
    ctx->Unmap(staging.Get(),0);
    return dev->GetDeviceRemovedReason();
}
