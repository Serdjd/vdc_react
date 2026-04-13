'use client'

import {useT} from "@/lib/i18n/useT";
import React from "react";
import {useFormStatus} from "react-dom";
import {loginSubmit} from "@/component/login/action";
import Button from "./Button";
import { TextField } from "./Input";

export default function Registry() {

    const { t } = useT('auth')

    function RegistryForm({ children } : {children: React.ReactNode }) {
        return(
            <form method="post" className={"w-96 flex flex-col gap-6 p-8 items-center"}>
                <TextField 
                    label={t('login.email')} 
                    autoComplete={"email"} 
                    name={"email"} 
                    leadingIcon={"/icons/mail_24dp.svg"} 
                    type={"email"}
                />
                <TextField 
                    label={t('login.password')} 
                    autoComplete={"current-password"} 
                    name={"password"} 
                    leadingIcon={"/icons/lock_24dp.svg"} 
                    trailingIcon={"/icons/visibility_off_24dp.svg"}
                    trailingOffIcon={"/icons/visibility_24dp.svg"}
                    type={"password"}
                />
                { children }
            </form>
        )
    }

    function LoginButton() {
        const { pending } = useFormStatus()

        return (
            <Button label={t(pending ? 'registry.button.wait' : 'registry.button.text')}  props={{type:"submit", formAction: loginSubmit}}/>
        )
    }

    return(
        <RegistryForm>
            <LoginButton/>
        </RegistryForm>
    )
}