import {Published} from '../components/Site';
import { useState } from 'react';
import {
  MemberPage,
  Panel,
  Row,
  Copy,
  Loading,
  useRemote,
  when
} from '../components/Member';

export default function Promotion() {
  const account = useRemote('/auth/me');
  const state = useRemote('/club/invitations', 15000);
  const [panel, open] = useState('');
  const [message, setMessage] = useState('');

  const code = account.data?.referral_code || '';
  const link = code
    ? window.location.origin +
      '/register?ref=' +
      encodeURIComponent(code)
    : '';

  const data = state.data;
  const invited = data?.refs || [];
  const team = Number(data?.team || 0);

  async function share() {
    if (!link) return;

    if (!navigator.share) {
      setMessage('Use Copy link to share your invitation.');
      return;
    }

    try {
      await navigator.share({
        title: 'Join KHELV CLUB',
        text: 'Join KHELV CLUB',
        url: link
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        setMessage('Use Copy link to share your invitation.');
      }
    }
  }

  return (
    <MemberPage title="Agency">
      <Published section="promotions"/>
      <Loading state={account} />
      <Loading state={state} />

      {code && (
        <>
          <div className="member-hero agency">
            <h2>Invite Friends</h2>
            <p>Share your invitation link with friends.</p>

            <div className="member-pair">
              <div>
                <strong>{invited.length}</strong>
                <small>Direct invitations</small>
              </div>

              <div>
                <strong>{team}</strong>
                <small>Team invitations</small>
              </div>
            </div>
          </div>

          <section className="promotion-tools">
            <button
              className="member-primary"
              onClick={() => open('Invitation link')}
            >
              INVITATION LINK
            </button>

            <Copy text={code} className="member-row">
              <span>Copy invitation code</span>
              {code}
            </Copy>

            <Row
              title="Invited members"
              icon="member"
              onClick={() => { state.reload(); open('Invited members'); }}
            />

            <Row
              title="Invitation rules"
              icon="list"
              onClick={() => open('Invitation rules')}
            />

            <Row
              title="Customer service"
              icon="help"
              to="/account?view=Support"
            />
          </section>

          <section className="member-box">
            <h2>Promotion Data</h2>

            <div className="member-pair">
              <div>
                <strong>{invited.length}</strong>
                <small>Registered invitations</small>
              </div>

              <div>
                <strong>{invited.length + team}</strong>
                <small>Total team size</small>
              </div>
            </div>
          </section>

          {panel && (
            <Panel
              title={panel}
              onClose={() => {
                open('');
                setMessage('');
              }}
            >
              {message && <p role="status">{message}</p>}

              {panel === 'Invitation link' && (
                <>
                  <p style={{ overflowWrap: 'anywhere' }}>{link}</p>

                  <Copy text={link} className="member-primary">
                    Copy link
                  </Copy>

                  {navigator.share && (
                    <button
                      className="member-primary"
                      onClick={share}
                    >
                      Share
                    </button>
                  )}
                </>
              )}

              {panel === 'Invitation rules' && (
                <p>
                  Invite new members using your referral link.
                  Registered members will appear in your
                  invitation list. No self-referrals.
                  See Activity for eligible invite rewards.
                </p>
              )}

              {panel === 'Invited members' && (
                invited.length ? (
                  invited.map((member) => (
                    <div
                      className="member-line"
                      key={member.id}
                    >
                      <span>
                        {member.public_id}
                        <small>
                          Registered {when(member.created_at)}
                        </small>
                      </span>
                    </div>
                  ))
                ) : (
                  <p>No invited members yet.</p>
                )
              )}
            </Panel>
          )}
        </>
      )}
    </MemberPage>
  );
}
