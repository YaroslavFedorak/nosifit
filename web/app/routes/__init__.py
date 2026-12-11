from .auth.main import auth_bp
from .public.root import root_bp
from .public.funnel import funnel_bp

from .public.marketing import public_bp
from .public.info import info_bp

from .auth.oauth_google import google_bp
from .auth.oauth_github import github_bp
from .auth.email_verification import email_verification_bp
from .auth.complete_profile import complete_profile_bp
from .auth.telegram_link import telegram_link_bp

from .profile.summary import profile_summary_bp
from .profile.profile_update import profile_update_bp
from .profile.password_change import password_change_bp
from .profile.email_change import email_change_bp
from .profile.delete_account_request import delete_request_bp
from .profile.delete_account_confirm import delete_confirm_bp
from .profile.delete_account_final import delete_final_bp
from .profile.oauth_disconnect import oauth_disconnect_bp
from .profile.connected_accounts import connected_accounts_bp

from .admin.analytics import admin_analytics_bp
from .admin.submissions import admin_submissions_bp
from .legal.pages import legal_bp

from .spa.pages import spa_pages_bp
from .spa.legacy import legacy_pages_bp


PAGE_BLUEPRINTS = (
    auth_bp,
    google_bp,
    github_bp,
    email_verification_bp,
    complete_profile_bp,
    telegram_link_bp,
    root_bp,
    funnel_bp,
    public_bp,
    info_bp,
    profile_summary_bp,
    profile_update_bp,
    password_change_bp,
    email_change_bp,
    delete_request_bp,
    delete_confirm_bp,
    delete_final_bp,
    oauth_disconnect_bp,
    connected_accounts_bp,
    admin_analytics_bp,
    admin_submissions_bp,
    legal_bp,
    spa_pages_bp,
    legacy_pages_bp,
)


def register_pages(app):
    for blueprint in PAGE_BLUEPRINTS:
        app.register_blueprint(blueprint)
