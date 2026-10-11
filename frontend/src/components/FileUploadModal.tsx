import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { App as AntApp, Button, Form, Input, Modal, Upload } from 'antd'
import type { UploadFile } from 'antd'
import { InboxOutlined } from '@ant-design/icons'

import { api, apiError } from '../api/client'
import { toLocalIso } from '../lib/jalali'
import { JalaliDateTimePicker } from './JalaliDates'

/**
 * Add-file modal for patient-level files (shared by the «همه فایل‌ها» view
 * and the appointment's «فایل‌های این روز» tab). With a physical file it
 * POSTs multipart; without one it creates a note-only row. The creation
 * timestamp defaults to `defaultCreated` (an appointment's time when opened
 * from a visit's day tab) or now, and stays editable (1.4.6).
 */
export default function FileUploadModal({
  open,
  patientId,
  defaultCreated,
  onClose,
}: {
  open: boolean
  patientId: number
  defaultCreated?: string | null
  onClose: () => void
}) {
  const { message } = AntApp.useApp()
  const qc = useQueryClient()
  const [form] = Form.useForm<{ description: string; notes?: string; created_at?: string }>()
  const [fileList, setFileList] = useState<UploadFile[]>([])

  // fresh-open state: reset + the default timestamp
  useEffect(() => {
    if (!open) return
    form.resetFields()
    setFileList([])
    form.setFieldsValue({ created_at: defaultCreated ?? toLocalIso() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, defaultCreated])

  const save = useMutation({
    mutationFn: async (v: { description: string; notes?: string; created_at?: string }) => {
      const f = fileList[0]?.originFileObj
      if (f) {
        const fd = new FormData()
        fd.append('file', f)
        fd.append('description', v.description ?? '')
        fd.append('notes', v.notes ?? '')
        if (v.created_at) fd.append('created_at', v.created_at)
        return (await api.post(`/patients/${patientId}/files`, fd)).data
      }
      return (
        await api.post(`/patients/${patientId}/files/note`, {
          description: v.description ?? '',
          notes: v.notes ?? '',
          ...(v.created_at ? { created_at: v.created_at } : {}),
        })
      ).data
    },
    onSuccess: async () => {
      message.success('ثبت شد')
      onClose()
      await qc.invalidateQueries({ queryKey: ['patient-files'] })
      await qc.invalidateQueries({ queryKey: ['visit-files'] })
    },
    onError: (err) => message.error(apiError(err).message),
  })

  return (
    <Modal
      open={open}
      title="افزودن فایل"
      okText="ذخیره"
      cancelText="انصراف"
      maskClosable={false}
      onCancel={onClose}
      confirmLoading={save.isPending}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)}>
        <Form.Item
          name="description"
          label="شرح"
          rules={[{ required: true, message: 'شرح الزامی است' }]}
        >
          <Input maxLength={128} placeholder="مثلاً گزارش آزمایش" />
        </Form.Item>
        <Form.Item name="notes" label="یادداشت">
          <Input.TextArea rows={2} maxLength={10000} placeholder="اختیاری" />
        </Form.Item>
        <Form.Item name="created_at" label="تاریخ و زمان ثبت">
          <JalaliDateTimePicker />
        </Form.Item>
        <Form.Item label="فایل (اختیاری — بدون فایل، فقط شرح و یادداشت ثبت می‌شود)">
          <Upload
            maxCount={1}
            fileList={fileList}
            beforeUpload={() => false}
            onChange={({ fileList: fl }) => setFileList(fl.slice(-1))}
          >
            <Button icon={<InboxOutlined />}>انتخاب فایل…</Button>
          </Upload>
        </Form.Item>
      </Form>
    </Modal>
  )
}
