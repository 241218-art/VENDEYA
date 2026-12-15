<#import "template.ftl" as layout>
<#import "field.ftl" as field>
<#import "buttons.ftl" as buttons>
<#import "social-providers.ftl" as identityProviders>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password') displayInfo=realm.password && realm.registrationAllowed && !registrationDisabled??; section>
<!-- template: login.ftl -->

    <#if section = "header">
        <span class="vendeya-brand" role="img" aria-label="VendeYA. Sistema de Ventas y POS Bodega. Acceso al Punto de Venta, Móvil.">
            <span class="vendeya-brand__identity">
                <svg class="vendeya-brand__mark" viewBox="0 0 48 48" fill="none" aria-hidden="true" focusable="false">
                    <path d="M5 8h5l4.4 21.1a4 4 0 0 0 3.9 3.2h17.3a4 4 0 0 0 3.8-2.8L43 17H13" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="m20 22 5 5 10-11" stroke="#45d4b3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
                    <circle cx="19" cy="39" r="2.6" fill="currentColor"/>
                    <circle cx="35" cy="39" r="2.6" fill="currentColor"/>
                </svg>
                <span class="vendeya-brand__name">VendeYA</span>
            </span>
            <span class="vendeya-brand__description">Sistema de Ventas y POS Bodega</span>
            <span class="vendeya-brand__channel">Acceso al Punto de Venta <span aria-hidden="true">·</span> Móvil</span>
        </span>
        <span class="vendeya-greeting">¡Hola! Bienvenido</span>
    <#elseif section = "form">
        <div id="kc-form" class="vendeya-login-form">
          <div id="kc-form-wrapper">
            <#if realm.password>
                <p class="vendeya-subtitle" data-profile-context>Inicia sesión para ingresar al punto de venta</p>
                <div class="vendeya-profile" role="group" aria-labelledby="vendeya-profile-label">
                    <span id="vendeya-profile-label" class="vendeya-profile__label">Elige tu perfil</span>
                    <div class="vendeya-profile__choices">
                        <button class="vendeya-profile__option is-selected" type="button" data-profile-mode="seller" aria-pressed="true" aria-controls="kc-form-login">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                                <circle cx="12" cy="8" r="3.25" stroke="currentColor" stroke-width="1.8"/>
                                <path d="M5.5 19v-1.4a6.5 6.5 0 0 1 13 0V19h-13Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                            <span>Vendedor / Cajero</span>
                        </button>
                        <button class="vendeya-profile__option" type="button" data-profile-mode="admin" aria-pressed="false" aria-controls="kc-form-login">
                            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
                                <path d="M12 3 19 6v5.1c0 4.1-2.8 7.8-7 9.9-4.2-2.1-7-5.8-7-9.9V6l7-3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
                                <circle cx="12" cy="10" r="2.1" stroke="currentColor" stroke-width="1.6"/>
                                <path d="M8.8 16a3.2 3.2 0 0 1 6.4 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
                            </svg>
                            <span>Administrador</span>
                        </button>
                    </div>
                </div>
                <form id="kc-form-login" class="${properties.kcFormClass!}" onsubmit="login.disabled = true; return true;" action="${url.loginAction}" method="post" novalidate="novalidate">
                    <#if !usernameHidden??>
                        <#assign label>Usuario o correo electrónico</#assign>
                        <@field.input name="username" label=label error=kcSanitize(messagesPerField.getFirstError('username','password'))?no_esc autofocus=true autocomplete="username" value=login.username!'' />
                        <div class="${properties.kcFormGroupClass}">
                            <div class="${properties.kcFormGroupLabelClass}">
                                <label for="password" class="${properties.kcFormLabelClass}">
                                    <span class="${properties.kcFormLabelTextClass}">Contraseña</span>
                                </label>
                            </div>
                            <div class="${properties.kcInputGroup}">
                                <div class="${properties.kcInputGroupItemClass} ${properties.kcFill}">
                                    <span class="${properties.kcInputClass}">
                                        <input id="password" name="password" type="password" autocomplete="current-password" <#if usernameHidden??>autofocus</#if>
                                               aria-invalid="<#if messagesPerField.existsError('username','password')>true</#if>"/>
                                    </span>
                                </div>
                                <div class="${properties.kcInputGroupItemClass}">
                                    <button class="${properties.kcFormPasswordVisibilityButtonClass}" type="button" aria-label="Mostrar contraseña"
                                            aria-controls="password" data-password-toggle
                                            data-icon-show="${properties.kcFormPasswordVisibilityIconShow}" data-icon-hide="${properties.kcFormPasswordVisibilityIconHide}"
                                            data-label-show="Mostrar contraseña" data-label-hide="Ocultar contraseña" id="password-show-password">
                                        <i class="${properties.kcFormPasswordVisibilityIconShow}" aria-hidden="true"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="${properties.kcFormHelperTextClass}" aria-live="polite">
                                <div class="${properties.kcInputHelperTextClass}">
                                    <#if realm.rememberMe && !usernameHidden??>
                                        <@field.checkbox name="rememberMe" label="Mantener la sesión iniciada" value=login.rememberMe?? />
                                    </#if>
                                    <#if realm.resetPasswordAllowed>
                                        <div class="${properties.kcInputHelperTextItemClass}">
                                            <span class="${properties.kcInputHelperTextItemTextClass}">
                                                <a href="${url.loginResetCredentialsUrl}">¿Olvidaste tu contraseña?</a>
                                            </span>
                                        </div>
                                    </#if>
                                </div>
                            </div>
                        </div>
                    <#else>
                        <div class="${properties.kcFormGroupClass}">
                            <div class="${properties.kcFormGroupLabelClass}">
                                <label for="password" class="${properties.kcFormLabelClass}">
                                    <span class="${properties.kcFormLabelTextClass}">Contraseña</span>
                                </label>
                            </div>
                            <div class="${properties.kcInputGroup}">
                                <div class="${properties.kcInputGroupItemClass} ${properties.kcFill}">
                                    <span class="${properties.kcInputClass}">
                                        <input id="password" name="password" type="password" autocomplete="current-password" autofocus
                                               aria-invalid="<#if messagesPerField.existsError('username','password')>true</#if>"/>
                                    </span>
                                </div>
                                <div class="${properties.kcInputGroupItemClass}">
                                    <button class="${properties.kcFormPasswordVisibilityButtonClass}" type="button" aria-label="Mostrar contraseña"
                                            aria-controls="password" data-password-toggle
                                            data-icon-show="${properties.kcFormPasswordVisibilityIconShow}" data-icon-hide="${properties.kcFormPasswordVisibilityIconHide}"
                                            data-label-show="Mostrar contraseña" data-label-hide="Ocultar contraseña" id="password-show-password">
                                        <i class="${properties.kcFormPasswordVisibilityIconShow}" aria-hidden="true"></i>
                                    </button>
                                </div>
                            </div>
                            <div class="${properties.kcFormHelperTextClass}" aria-live="polite">
                                <div class="${properties.kcInputHelperTextClass}">
                                    <#if realm.rememberMe && !usernameHidden??>
                                        <@field.checkbox name="rememberMe" label="Mantener la sesión iniciada" value=login.rememberMe?? />
                                    </#if>
                                    <#if realm.resetPasswordAllowed>
                                        <div class="${properties.kcInputHelperTextItemClass}">
                                            <span class="${properties.kcInputHelperTextItemTextClass}">
                                                <a href="${url.loginResetCredentialsUrl}">¿Olvidaste tu contraseña?</a>
                                            </span>
                                        </div>
                                    </#if>
                                </div>
                            </div>
                        </div>
                    </#if>

                    <input type="hidden" id="id-hidden-input" name="credentialId" <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>/>
                    <div class="${properties.kcFormGroupClass}">
                        <div class="${properties.kcFormActionGroupClass}">
                            <button class="${properties.kcButtonPrimaryClass} ${properties.kcButtonBlockClass}" name="login" id="kc-login" type="submit">
                                Iniciar sesión
                            </button>
                        </div>
                    </div>
                </form>
            </#if>
            </div>
        </div>
    <#elseif section = "socialProviders" >
        <#if realm.password && social.providers?? && social.providers?has_content>
            <@identityProviders.show social=social/>
        </#if>
    <#elseif section = "info" >
        <#if realm.password && realm.registrationAllowed && !registrationDisabled??>
            <div id="kc-registration-container">
                <div id="kc-registration">
                    <span>¿No tienes una cuenta? <a href="${url.registrationUrl}">Regístrate</a></span>
                </div>
            </div>
        </#if>
    </#if>

</@layout.registrationLayout>
