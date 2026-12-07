#!/usr/bin/env python3
"""Branded account emails: Resend domain + Supabase custom SMTP + tap-to-confirm templates.

Run from a Claude session whose environment injects:
  - a Resend API key (full access) for api.resend.com
  - a Supabase access token for api.supabase.com
The script never prints a key. Each step is safe to re-run.

  python3 tools/setup_email.py domain     # add trademastery.ca to Resend and print the DNS records to add
  python3 tools/setup_email.py verify     # ask Resend to verify and show each record's status
  python3 tools/setup_email.py smtp       # create a sending-only key and switch Supabase to Resend SMTP
  python3 tools/setup_email.py templates  # install tools/email-templates.json and raise the email rate limit
  python3 tools/setup_email.py status     # show what is configured (no secrets)
"""
import json, os, sys, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOMAIN = 'trademastery.ca'
SENDER = 'hello@trademastery.ca'
PROJECT = 'ssmoewvwvstfnjswliih'
RESEND = 'https://api.resend.com'
SUPA = f'https://api.supabase.com/v1/projects/{PROJECT}/config/auth'
DUMMY = 'Bearer injected-by-proxy'  # the environment's proxy replaces this with the real key


def call(method, url, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={
        'Authorization': DUMMY, 'Content-Type': 'application/json', 'User-Agent': 'trade-mastery-setup'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            txt = r.read().decode()
            return r.status, (json.loads(txt) if txt else {})
    except urllib.error.HTTPError as e:
        txt = e.read().decode()
        try:
            return e.code, json.loads(txt)
        except ValueError:
            return e.code, {'raw': txt[:300]}


def find_domain():
    s, d = call('GET', RESEND + '/domains')
    if s != 200:
        sys.exit(f'Resend API refused ({s}): {d}')
    for x in d.get('data', []):
        if x.get('name') == DOMAIN:
            return x
    return None


def show_records(dom):
    s, d = call('GET', f"{RESEND}/domains/{dom['id']}")
    print(f"Domain {d.get('name')}: status {d.get('status')} (region {d.get('region')})")
    for r in d.get('records', []):
        name = r.get('name') or '@'
        pr = f"  priority {r['priority']}" if r.get('priority') is not None else ''
        print(f"- {r.get('type'):4} name '{name}'  ->  {r.get('value')}{pr}   [{r.get('status')}]")
    return d


def domain():
    dom = find_domain()
    if not dom:
        s, dom = call('POST', RESEND + '/domains', {'name': DOMAIN, 'region': 'us-east-1'})
        if s not in (200, 201):
            sys.exit(f'Could not add the domain ({s}): {dom}')
        print('Added', DOMAIN, 'to Resend.')
    show_records(dom)


def verify():
    dom = find_domain() or sys.exit('Run "domain" first.')
    call('POST', f"{RESEND}/domains/{dom['id']}/verify")
    d = show_records(dom)
    print('VERIFIED' if d.get('status') == 'verified' else 'Not verified yet: DNS can take a few minutes. Run "verify" again.')


def smtp():
    dom = find_domain() or sys.exit('Run "domain" first.')
    s, d = call('GET', f"{RESEND}/domains/{dom['id']}")
    if d.get('status') != 'verified':
        sys.exit('The domain is not verified yet; run "verify" first.')
    s, k = call('POST', RESEND + '/api-keys', {'name': 'supabase-smtp', 'permission': 'sending_access', 'domain_id': dom['id']})
    if s not in (200, 201) or not k.get('token'):
        sys.exit(f'Could not create the sending key ({s}).')
    s, r = call('PATCH', SUPA, {
        'smtp_host': 'smtp.resend.com', 'smtp_port': '465', 'smtp_user': 'resend', 'smtp_pass': k['token'],
        'smtp_admin_email': SENDER, 'smtp_sender_name': 'Trade Mastery', 'smtp_max_frequency': 60})
    k = None
    print('Supabase SMTP switched to Resend.' if s == 200 else f'Supabase refused ({s}): {r}')


def templates():
    t = json.load(open(os.path.join(ROOT, 'tools/email-templates.json')))
    body = {k: v for k, v in t.items() if k.startswith('mailer_')}
    body['rate_limit_email_sent'] = 30
    s, r = call('PATCH', SUPA, body)
    print('Templates installed and the limit raised to 30 emails an hour.' if s == 200 else f'Supabase refused ({s}): {r}')


def status():
    s, d = call('GET', SUPA)
    if s != 200:
        sys.exit(f'Supabase refused ({s})')
    print('SMTP host:', d.get('smtp_host'), '| sender:', d.get('smtp_admin_email'), '| password set:', bool(d.get('smtp_pass')))
    print('Emails per hour:', d.get('rate_limit_email_sent'))
    print('Confirmation subject:', d.get('mailer_subjects_confirmation'))
    print('Tap-to-confirm link in confirmation template:', 'th={{ .TokenHash }}' in (d.get('mailer_templates_confirmation_content') or ''))
    print('Tap-to-confirm link in reset template:', 'th={{ .TokenHash }}' in (d.get('mailer_templates_recovery_content') or ''))


if __name__ == '__main__':
    {'domain': domain, 'verify': verify, 'smtp': smtp, 'templates': templates, 'status': status}.get(
        (sys.argv[1:] or ['status'])[0], status)()
