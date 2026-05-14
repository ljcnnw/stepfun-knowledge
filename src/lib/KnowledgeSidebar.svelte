<script lang="ts">
  import { onMount } from 'svelte';
  import { Upload, Plus, RefreshCw, Check, X, Trash2, Link2Off } from 'lucide-svelte';

  interface Props {
    apiKey: string;
    vectorStoreId: string;
    ragEnabled: boolean;
    onchange: (detail: { vectorStoreId: string; ragEnabled: boolean }) => void;
  }

  let { apiKey, vectorStoreId = $bindable(''), ragEnabled = $bindable(false), onchange }: Props = $props();

  interface FileItem {
    id: string;
    filename: string;
    status: string;
  }
  interface StoreItem {
    id: string;
    name: string;
  }
  interface StoreFileItem {
    id: string;
    file_id?: string;
    filename?: string;
    status?: string;
  }

  let files: FileItem[] = $state([]);
  let stores: StoreItem[] = $state([]);
  let storeFiles: StoreFileItem[] = $state([]);
  let newStoreName = $state('');
  let uploading = $state(false);
  let creating = $state(false);
  let loadingFiles = $state(false);
  let loadingStores = $state(false);
  let loadingStoreFiles = $state(false);
  let selectedFileIds: Record<string, boolean> = $state({});
  let fileInput: HTMLInputElement;

  function jsonHeaders() {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) h['x-api-key'] = apiKey;
    return h;
  }
  function authHeaders() {
    const h: Record<string, string> = {};
    if (apiKey) h['x-api-key'] = apiKey;
    return h;
  }

  // 统一处理响应：错误时直接弹窗显示后端原始内容
  async function handleResponse(resp: Response, label: string): Promise<any> {
    let body: any = null;
    let raw = '';
    try {
      raw = await resp.text();
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    if (!resp.ok) {
      const detail = body ? JSON.stringify(body, null, 2) : raw || `HTTP ${resp.status}`;
      alert(`[${label}] 失败 (${resp.status})\n\n${detail}`);
      throw new Error(`${label} failed: ${resp.status}`);
    }
    return body;
  }

  async function refreshFiles() {
    if (!apiKey) return;
    loadingFiles = true;
    try {
      const resp = await fetch('/api/knowledge/upload', { headers: authHeaders() });
      const data = await handleResponse(resp, '获取文件列表');
      files = (data?.data || []).map((f: any) => ({ id: f.id, filename: f.filename, status: f.status }));
    } catch {
      // alert 已在 handleResponse 内
    } finally {
      loadingFiles = false;
    }
  }

  async function refreshStores() {
    if (!apiKey) return;
    loadingStores = true;
    try {
      const resp = await fetch('/api/knowledge/stores', { headers: authHeaders() });
      const data = await handleResponse(resp, '获取知识库列表');
      stores = (data?.data || []).map((s: any) => ({ id: s.id, name: s.name }));
    } catch {
    } finally {
      loadingStores = false;
    }
  }

  async function refreshStoreFiles() {
    if (!apiKey || !vectorStoreId) {
      storeFiles = [];
      return;
    }
    loadingStoreFiles = true;
    try {
      const resp = await fetch(`/api/knowledge/stores/${vectorStoreId}/files`, { headers: authHeaders() });
      const data = await handleResponse(resp, '获取知识库文件列表');
      storeFiles = (data?.data || []).map((f: any) => ({
        id: f.id,
        file_id: f.file_id || f.id,
        filename: f.filename,
        status: f.status
      }));
    } catch {
    } finally {
      loadingStoreFiles = false;
    }
  }

  async function uploadFile(file: File) {
    if (!apiKey) return;
    uploading = true;
    try {
      const form = new FormData();
      form.append('file', file);
      const resp = await fetch('/api/knowledge/upload', { method: 'POST', headers: authHeaders(), body: form });
      await handleResponse(resp, '上传文件');
      await refreshFiles();
    } catch {
    } finally {
      uploading = false;
    }
  }

  async function deleteFile(id: string, filename: string) {
    if (!confirm(`确定删除文件 "${filename}"？此操作不可撤销。`)) return;
    try {
      const resp = await fetch(`/api/knowledge/upload/${id}`, { method: 'DELETE', headers: authHeaders() });
      await handleResponse(resp, '删除文件');
      await refreshFiles();
      delete selectedFileIds[id];
    } catch {
    }
  }

  async function createStore() {
    if (!newStoreName.trim()) return;
    creating = true;
    try {
      const resp = await fetch('/api/knowledge/stores', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify({ name: newStoreName.trim() })
      });
      const data = await handleResponse(resp, '创建知识库');
      newStoreName = '';
      await refreshStores();
      if (data?.id) setActive(data.id);
    } catch {
    } finally {
      creating = false;
    }
  }

  async function deleteStore(id: string, name: string) {
    if (!confirm(`确定删除知识库 "${name}"？文件本身不会被删除，但关联关系会清空。`)) return;
    try {
      const resp = await fetch(`/api/knowledge/stores/${id}`, { method: 'DELETE', headers: authHeaders() });
      await handleResponse(resp, '删除知识库');
      if (vectorStoreId === id) {
        vectorStoreId = '';
        storeFiles = [];
        onchange({ vectorStoreId, ragEnabled });
      }
      await refreshStores();
    } catch {
    }
  }

  async function linkSelectedFiles() {
    if (!vectorStoreId) {
      alert('请先选择一个知识库');
      return;
    }
    const fileIds = Object.keys(selectedFileIds).filter(id => selectedFileIds[id]);
    if (!fileIds.length) {
      alert('请至少选择一个文件');
      return;
    }
    try {
      for (const id of fileIds) {
        const file = files.find(f => f.id === id);
        const description = file?.filename || id;
        const resp = await fetch(`/api/knowledge/stores/${vectorStoreId}/files`, {
          method: 'POST',
          headers: jsonHeaders(),
          body: JSON.stringify({ file_id: id, description })
        });
        await handleResponse(resp, `关联文件 ${description}`);
      }
      selectedFileIds = {};
      await refreshStoreFiles();
      alert('文件已关联到知识库');
    } catch {
    }
  }

  async function unlinkFile(fileId: string, filename?: string) {
    if (!vectorStoreId) return;
    if (!confirm(`从当前知识库移除 "${filename || fileId}"？文件本身不会被删除。`)) return;
    try {
      const resp = await fetch(`/api/knowledge/stores/${vectorStoreId}/files/${fileId}`, {
        method: 'DELETE',
        headers: authHeaders()
      });
      await handleResponse(resp, '从知识库移除文件');
      await refreshStoreFiles();
    } catch {
    }
  }

  function setActive(id: string) {
    vectorStoreId = id;
    onchange({ vectorStoreId, ragEnabled });
    refreshStoreFiles();
  }

  function toggleRag() {
    ragEnabled = !ragEnabled;
    onchange({ vectorStoreId, ragEnabled });
  }

  function handleFileSelect(e: Event) {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      uploadFile(input.files[0]);
      input.value = '';
    }
  }

  onMount(() => {
    if (apiKey) {
      refreshFiles();
      refreshStores();
      if (vectorStoreId) refreshStoreFiles();
    }
  });
</script>

<div class="flex h-full flex-col gap-3 p-2">
  <div class="flex items-center justify-between">
    <h2 class="text-lg font-semibold">知识库</h2>
    <label class="label cursor-pointer gap-2 text-xs">
      <span>启用RAG</span>
      <input type="checkbox" class="toggle toggle-sm toggle-primary" checked={ragEnabled} onchange={toggleRag} />
    </label>
  </div>

  {#if !apiKey}
    <div class="alert alert-warning text-xs">请先在Server Setting中配置API Key</div>
  {/if}

  <!-- 1. 上传/管理文件 -->
  <div class="rounded-box border border-slate-300/30 p-2">
    <div class="mb-2 flex items-center justify-between">
      <span class="text-sm font-medium">1. 文件管理</span>
      <button onclick={refreshFiles} disabled={loadingFiles || !apiKey} class="btn btn-xs btn-ghost" title="刷新">
        <RefreshCw size={12} class={loadingFiles ? 'animate-spin' : ''} />
      </button>
    </div>

    <input bind:this={fileInput} type="file" onchange={handleFileSelect} class="hidden" />
    <button onclick={() => fileInput.click()} disabled={uploading || !apiKey} class="btn btn-sm btn-outline w-full">
      <Upload size={14} />
      {uploading ? '上传中...' : '选择文件上传'}
    </button>

    <div class="mt-2 max-h-40 overflow-y-auto text-xs">
      {#each files as f (f.id)}
        <div class="group flex items-center gap-2 py-1 hover:bg-base-200 rounded px-1">
          <input type="checkbox" class="checkbox checkbox-xs" bind:checked={selectedFileIds[f.id]} />
          <span class="flex-1 truncate" title={f.filename}>{f.filename}</span>
          <span class="badge badge-xs {f.status === 'success' ? 'badge-success' : 'badge-ghost'}">{f.status}</span>
          <button
            onclick={() => deleteFile(f.id, f.filename)}
            class="opacity-0 group-hover:opacity-100 text-error hover:scale-110"
            title="删除文件"
          >
            <Trash2 size={12} />
          </button>
        </div>
      {:else}
        <div class="text-center text-gray-500 py-2">暂无文件</div>
      {/each}
    </div>
  </div>

  <!-- 2. 知识库管理 -->
  <div class="rounded-box border border-slate-300/30 p-2">
    <div class="mb-2 flex items-center justify-between">
      <span class="text-sm font-medium">2. 知识库</span>
      <button onclick={refreshStores} disabled={loadingStores || !apiKey} class="btn btn-xs btn-ghost" title="刷新">
        <RefreshCw size={12} class={loadingStores ? 'animate-spin' : ''} />
      </button>
    </div>

    <div class="join w-full">
      <input bind:value={newStoreName} placeholder="知识库名称" class="input input-sm join-item flex-1" disabled={!apiKey} />
      <button onclick={createStore} disabled={creating || !apiKey || !newStoreName.trim()} class="btn btn-sm btn-primary join-item">
        <Plus size={14} />
      </button>
    </div>

    <div class="mt-2 max-h-40 overflow-y-auto text-xs">
      {#each stores as s (s.id)}
        <div class="group flex items-center gap-1 rounded hover:bg-base-200 {vectorStoreId === s.id ? 'bg-primary/20' : ''}">
          <button onclick={() => setActive(s.id)} class="flex flex-1 items-center gap-2 py-1 px-1 text-left">
            {#if vectorStoreId === s.id}<Check size={12} class="text-primary" />{:else}<span class="w-3"></span>{/if}
            <span class="flex-1 truncate">{s.name}</span>
            <span class="text-gray-400 font-mono text-[10px]">{s.id.slice(-6)}</span>
          </button>
          <button
            onclick={() => deleteStore(s.id, s.name)}
            class="opacity-0 group-hover:opacity-100 text-error hover:scale-110 px-1"
            title="删除知识库"
          >
            <Trash2 size={12} />
          </button>
        </div>
      {:else}
        <div class="text-center text-gray-500 py-2">暂无知识库</div>
      {/each}
    </div>
  </div>

  <!-- 3. 关联文件 -->
  <div class="rounded-box border border-slate-300/30 p-2">
    <div class="mb-2 flex items-center justify-between">
      <span class="text-sm font-medium">3. 关联文件到知识库</span>
      <button onclick={refreshStoreFiles} disabled={loadingStoreFiles || !apiKey || !vectorStoreId} class="btn btn-xs btn-ghost" title="刷新">
        <RefreshCw size={12} class={loadingStoreFiles ? 'animate-spin' : ''} />
      </button>
    </div>

    <button onclick={linkSelectedFiles} disabled={!apiKey || !vectorStoreId} class="btn btn-sm btn-secondary w-full">
      关联选中文件
    </button>
    <div class="mt-1 text-[10px] text-gray-500">
      当前知识库: {vectorStoreId ? vectorStoreId.slice(-8) : '未选择'}
    </div>

    {#if vectorStoreId}
      <div class="mt-2 text-[11px] text-gray-500">已关联文件：</div>
      <div class="mt-1 max-h-40 overflow-y-auto text-xs">
        {#each storeFiles as sf (sf.id)}
          <div class="group flex items-center gap-2 py-1 hover:bg-base-200 rounded px-1">
            <span class="flex-1 truncate" title={sf.filename}>{sf.filename || sf.file_id || sf.id}</span>
            {#if sf.status}
              <span class="badge badge-xs {sf.status === 'success' ? 'badge-success' : 'badge-ghost'}">{sf.status}</span>
            {/if}
            <button
              onclick={() => unlinkFile(sf.file_id || sf.id, sf.filename)}
              class="opacity-0 group-hover:opacity-100 text-warning hover:scale-110"
              title="从知识库移除"
            >
              <Link2Off size={12} />
            </button>
          </div>
        {:else}
          <div class="text-center text-gray-500 py-2">该知识库暂无关联文件</div>
        {/each}
      </div>
    {/if}
  </div>
</div>
