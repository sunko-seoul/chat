/**
 * 뤼이도(Riido) 협업툴 커넥터.
 *
 * Riido Open API (workspace key 인증)를 사용하여
 * 컴포넌트(Epic/마일스톤/태스크/서브태스크)를 조회한다.
 *
 * API 문서: https://platform.riido.io/api/docs/open-workspace-keys/reference/index.html
 * 인증: X-Workspace-Api-Key 헤더
 */

const RIIDO_API_BASE = 'https://api.riido.io';

export interface RiidoConfig {
  auth_type: 'api_key';
  workspace_id: string;
  team_id: string;
}

export interface RuidoTask {
  id: string;
  title: string;
  status: 'todo' | 'in_progress' | 'done';
  status_name?: string;
  due_date?: string;
  assignee?: string;
  component_type?: string;
  key_number?: string;
}

/** Riido status type → 내부 status 매핑 */
function mapStatus(statusType?: string): 'todo' | 'in_progress' | 'done' {
  if (statusType === 'inProgress') return 'in_progress';
  if (statusType === 'completed') return 'done';
  return 'todo';
}

/**
 * Riido 워크스페이스의 비아카이브 컴포넌트(할일)를 조회한다.
 * config에 workspace_id, team_id가 필요하다.
 */
export async function fetchRuidoTasks(
  accessToken: string,
  config?: RiidoConfig,
): Promise<RuidoTask[]> {
  if (!accessToken || !config?.workspace_id || !config?.team_id) return [];

  const url = new URL(
    `/workspaces/${config.workspace_id}/open-api/v1/teams/${config.team_id}/components/lists`,
    RIIDO_API_BASE,
  );

  const res = await fetch(url, {
    headers: { 'X-Workspace-Api-Key': accessToken },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Riido API error: ${res.status}`);
  }

  const data: unknown = await res.json();

  // 응답: 배열 또는 { components: [], meta: {} }
  const components: Record<string, unknown>[] = Array.isArray(data)
    ? data
    : (data as { components?: Record<string, unknown>[] }).components ?? [];

  return components.map((c) => {
    const status = c.status as { statusType?: string; statusName?: string } | undefined;
    const members = c.componentMembers as
      | Array<{ teamMember?: { workspaceMember?: { name?: string } } }>
      | undefined;

    return {
      id: c.id as string,
      title: (c.title as string) ?? '',
      status: mapStatus(status?.statusType),
      status_name: status?.statusName,
      due_date: (c.endDate as string)?.slice(0, 10),
      assignee: members?.[0]?.teamMember?.workspaceMember?.name,
      component_type: c.componentType as string | undefined,
      key_number: c.keyNumber as string | undefined,
    };
  });
}

/**
 * API 키 + workspace/team ID 유효성을 검증한다.
 * components/lists를 1건만 조회하여 200 응답 여부로 판단.
 */
export async function validateRiidoConnection(
  accessToken: string,
  config: RiidoConfig,
): Promise<{ valid: boolean; error?: string }> {
  const url = new URL(
    `/workspaces/${config.workspace_id}/open-api/v1/teams/${config.team_id}/components/lists`,
    RIIDO_API_BASE,
  );
  url.searchParams.set('page', '1');
  url.searchParams.set('limit', '1');

  try {
    const res = await fetch(url, {
      headers: { 'X-Workspace-Api-Key': accessToken },
      cache: 'no-store',
    });

    if (res.ok) return { valid: true };
    if (res.status === 401) return { valid: false, error: 'API Key가 유효하지 않습니다.' };
    if (res.status === 404) return { valid: false, error: 'Workspace ID 또는 Team ID가 올바르지 않습니다.' };
    return { valid: false, error: `Riido API 오류 (${res.status})` };
  } catch {
    return { valid: false, error: 'Riido API에 연결할 수 없습니다.' };
  }
}
