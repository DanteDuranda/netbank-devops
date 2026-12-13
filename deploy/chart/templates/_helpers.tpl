{{- define "netbank.image" -}}
{{- $image := required (printf "nincs kiadott verzió: image.%s üres (lásd: release.yaml)" .name) (index .root.Values.image .name) -}}
{{- if not (regexMatch "@sha256:[0-9a-f]{64}$" $image) }}{{ fail "az image csak sha256 digesttel adható meg, taggel nem" }}{{ end -}}
{{ $image }}
{{- end }}

{{- define "netbank.labels" -}}
app.kubernetes.io/part-of: netbank
app.kubernetes.io/managed-by: argocd
{{- end }}

{{/* Az image USER sorából a kubelet csak a uid-ot veszi át; gid nélkül a csoport root lenne. */}}
{{- define "netbank.podSecurity" -}}
automountServiceAccountToken: false
enableServiceLinks: false
securityContext:
  runAsNonRoot: true
  runAsUser: {{ . }}
  runAsGroup: {{ . }}
  fsGroup: {{ . }}
  seccompProfile: {type: RuntimeDefault}
{{- end }}

{{- define "netbank.containerSecurity" -}}
securityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities: {drop: [ALL]}
{{- end }}

{{- define "netbank.secretEnv" -}}
- name: {{ .env }}
  valueFrom: {secretKeyRef: {name: {{ .secret }}, key: {{ .key }}}}
{{- end }}

{{- define "netbank.budget" -}}
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: {{ .name }}
  labels: {{- include "netbank.labels" . | nindent 4 }}
spec:
  minAvailable: 1
  selector: {matchLabels: {app: {{ .name }}}}
{{- end }}
