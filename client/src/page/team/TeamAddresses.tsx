import { useState } from "react";
import { useTeam } from "./TeamContext";
import addressApi, { type Address } from "../../api/addressApi";
import EmptyTeamNotice from "./EmptyTeamNotice";

export default function TeamAddresses() {
  const {
    addresses,
    isLoadingAddresses,
    errorAddresses,
    fetchAddresses,
    currentUser,
  } = useTeam();

  // 弹窗显示状态
  const [showModal, setShowModal] = useState(false);
  // 当前编辑的地址ID，为空表示新增
  const [currentAddressId, setCurrentAddressId] = useState<string | null>(null);
  // 表单数据
  const [form, setForm] = useState({ name: "", detail: "" });
  // 保存中状态
  const [isSaving, setIsSaving] = useState(false);

  const hasNoTeam = currentUser?.role === "hr" && !currentUser?.team;

  if (hasNoTeam) {
    return <EmptyTeamNotice />;
  }

  // 打开新增弹窗
  const openCreate = () => {
    setCurrentAddressId(null);
    setForm({ name: "", detail: "" });
    setShowModal(true);
  };

  // 打开编辑弹窗
  const openEdit = (address: Address) => {
    setCurrentAddressId(address._id);
    setForm({ name: address.name, detail: address.detail });
    setShowModal(true);
  };

  // 保存地址
  const handleSave = async () => {
    if (!form.name.trim()) {
      window.message.error("请填写地址名称");
      return;
    }
    setIsSaving(true);
    try {
      if (currentAddressId) {
        await addressApi.updateAddress(currentAddressId, {
          name: form.name,
          detail: form.detail,
        });
        window.message.success("地址更新成功");
      } else {
        if (!currentUser?.team) {
          window.message.error("请先选择团队");
          return;
        }
        await addressApi.createAddress({
          teamId: currentUser.team,
          name: form.name,
          detail: form.detail,
        });
        window.message.success("地址添加成功");
      }
      setShowModal(false);
      fetchAddresses();
    } catch (err: any) {
      window.message.error(err.message || "保存失败");
    } finally {
      setIsSaving(false);
    }
  };

  // 删除地址
  const handleDelete = async (address: Address) => {
    if (!window.confirm(`确定要删除地址「${address.name}」吗？`)) {
      return;
    }
    try {
      await addressApi.deleteAddress(address._id);
      window.message.success("地址已删除");
      fetchAddresses();
    } catch (err: any) {
      window.message.error(err.message || "删除失败");
    }
  };

  return (
    <section>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-neutral-800">地址管理</h2>
        <button
          type="button"
          className="rounded-lg bg-primary-500 px-4 py-2 text-white transition-colors hover:bg-primary-600"
          onClick={openCreate}
        >
          新增地址
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50">
              <tr className="text-left text-xs uppercase tracking-wider text-neutral-500">
                {["地址名称", "详细地址", "更新时间", "操作"].map((item) => (
                  <th key={item} className="px-6 py-3">
                    {item}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {isLoadingAddresses ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-8 text-center text-neutral-500"
                  >
                    加载中...
                  </td>
                </tr>
              ) : errorAddresses ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-8 text-center text-red-500"
                  >
                    {errorAddresses}
                  </td>
                </tr>
              ) : addresses.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-8 text-center text-neutral-500"
                  >
                    暂无地址，请先新增地址
                  </td>
                </tr>
              ) : (
                addresses.map((address) => (
                  <tr key={address._id}>
                    <td className="px-6 py-4 text-sm font-medium text-neutral-900">
                      {address.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-600">
                      {address.detail || "-"}
                    </td>
                    <td className="px-6 py-4 text-sm text-neutral-600">
                      {new Date(address.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      <button
                        type="button"
                        className="mr-3 text-primary-600 hover:text-primary-900"
                        onClick={() => openEdit(address)}
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        className="text-red-600 hover:text-red-900"
                        onClick={() => handleDelete(address)}
                      >
                        删除
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-neutral-800">
                {currentAddressId ? "编辑地址" : "新增地址"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-neutral-500 hover:text-neutral-700"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  地址名称
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-neutral-300 px-4 py-3"
                  placeholder="例如：总部、研发中心"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">
                  详细地址
                </label>
                <input
                  type="text"
                  className="w-full rounded-lg border border-neutral-300 px-4 py-3"
                  placeholder="例如：北京市海淀区中关村大街1号"
                  value={form.detail}
                  onChange={(e) => setForm({ ...form, detail: e.target.value })}
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-neutral-300 px-6 py-2.5 font-medium text-neutral-700 hover:bg-neutral-100"
              >
                取消
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="rounded-lg bg-primary-500 px-6 py-2.5 font-medium text-white hover:bg-primary-600 disabled:opacity-60"
              >
                {isSaving ? "保存中..." : "保存"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
